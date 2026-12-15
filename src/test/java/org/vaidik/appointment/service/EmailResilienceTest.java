package org.vaidik.appointment.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.vaidik.appointment.entity.EmailOutbox;
import org.vaidik.appointment.entity.EmailStatus;
import org.vaidik.appointment.repository.EmailOutboxRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailResilienceTest {

    @Mock
    private EmailTransport emailTransport;

    @Mock
    private EmailOutboxRepository outboxRepository;

    @Mock
    private EmailQueuePublisher queuePublisher;

    @Test
    void enqueueSetsPendingStatusAndGraceWindowBeforeRetryScheduler() {
        EmailDeliveryService service = new EmailDeliveryService(emailTransport, outboxRepository);
        when(outboxRepository.save(any(EmailOutbox.class))).thenAnswer(inv -> inv.getArgument(0));

        LocalDateTime before = LocalDateTime.now();
        EmailOutbox saved = service.enqueue("user@example.com", "Subject", "<p>Hi</p>", "OTP");

        assertThat(saved.getStatus()).isEqualTo(EmailStatus.PENDING);
        assertThat(saved.getRetryCount()).isZero();
        assertThat(saved.getNextAttemptAt()).isAfter(before.plusSeconds(45));
    }

    @Test
    void attemptSendSkipsAlreadySentOrDeadJobsToPreventDuplicates() throws Exception {
        EmailDeliveryService service = new EmailDeliveryService(emailTransport, outboxRepository);

        EmailOutbox sentJob = EmailOutbox.builder()
                .id(10L)
                .recipient("user@example.com")
                .subject("Subj")
                .htmlBody("<p>Body</p>")
                .emailType("OTP")
                .status(EmailStatus.SENT)
                .build();
        when(outboxRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(sentJob));

        assertThat(service.attemptSend(sentJob)).isTrue();
        verifyNoInteractions(emailTransport);

        EmailOutbox deadJob = EmailOutbox.builder()
                .id(11L)
                .recipient("user@example.com")
                .subject("Subj")
                .htmlBody("<p>Body</p>")
                .emailType("OTP")
                .status(EmailStatus.DEAD)
                .build();
        when(outboxRepository.findByIdForUpdate(11L)).thenReturn(Optional.of(deadJob));

        assertThat(service.attemptSend(deadJob)).isTrue();
        verifyNoInteractions(emailTransport);
    }

    @Test
    void attemptSendMarksSentOnSuccessAndFailedWithBackoffOnError() throws Exception {
        EmailDeliveryService service = new EmailDeliveryService(emailTransport, outboxRepository);

        EmailOutbox job = EmailOutbox.builder()
                .id(12L)
                .recipient("user@example.com")
                .subject("Subj")
                .htmlBody("<p>Body</p>")
                .emailType("OTP")
                .status(EmailStatus.PENDING)
                .retryCount(0)
                .maxRetries(6)
                .build();
        when(outboxRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(job));

        doThrow(new RuntimeException("Brevo 503")).when(emailTransport).send(any(), any(), any());
        assertThat(service.attemptSend(job)).isFalse();
        assertThat(job.getStatus()).isEqualTo(EmailStatus.FAILED);
        assertThat(job.getRetryCount()).isEqualTo(1);
        assertThat(job.getLastError()).contains("Brevo 503");

        reset(emailTransport);
        assertThat(service.attemptSend(job)).isTrue();
        assertThat(job.getStatus()).isEqualTo(EmailStatus.SENT);
        assertThat(job.getSentAt()).isNotNull();
        assertThat(job.getLastError()).isNull();
    }

    @Test
    @SuppressWarnings("unchecked")
    void retrySchedulerPicksUpBothFailedAndOrphanedPendingEmails() {
        EmailDeliveryService deliveryService = mock(EmailDeliveryService.class);
        EmailRetryScheduler scheduler = new EmailRetryScheduler(outboxRepository, deliveryService);

        EmailOutbox pendingOrphan = EmailOutbox.builder().id(1L).status(EmailStatus.PENDING).build();
        EmailOutbox failedJob = EmailOutbox.builder().id(2L).status(EmailStatus.FAILED).build();

        when(outboxRepository.findTop20ByStatusInAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(
                any(), any())).thenReturn(List.of(pendingOrphan, failedJob));

        scheduler.retryDueEmails();

        ArgumentCaptor<List<EmailStatus>> statusesCaptor = ArgumentCaptor.forClass(List.class);
        verify(outboxRepository).findTop20ByStatusInAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(
                statusesCaptor.capture(), any(LocalDateTime.class));
        assertThat(statusesCaptor.getValue()).containsExactlyInAnyOrder(EmailStatus.FAILED, EmailStatus.PENDING);

        verify(deliveryService).attemptSend(pendingOrphan);
        verify(deliveryService).attemptSend(failedJob);
    }

    @Test
    void emailServiceDeliversDirectlyWhenQueueDisabledAndFallsBackToQueueOnFailureWhenEnabled() {
        EmailDeliveryService deliveryService = mock(EmailDeliveryService.class);
        EmailOutbox job = EmailOutbox.builder().id(42L).status(EmailStatus.PENDING).build();
        when(deliveryService.enqueue(eq("u@example.com"), any(), any(), eq("OTP_PASSWORD_RESET")))
                .thenReturn(job);

        EmailService directEmailService = new EmailService(deliveryService, Optional.empty());
        when(deliveryService.attemptSend(job)).thenReturn(true);
        directEmailService.sendOtpEmail("u@example.com", "123456");
        verify(deliveryService).attemptSend(job);
        verifyNoInteractions(queuePublisher);

        EmailService queuedEmailService = new EmailService(deliveryService, Optional.of(queuePublisher));
        when(deliveryService.attemptSend(job)).thenReturn(false);
        queuedEmailService.sendOtpEmail("u@example.com", "123456");
        verify(queuePublisher).publish(42L);
    }

    @Test
    void consumerSkipsSentAndDeadJobsWithoutResending() {
        EmailDeliveryService deliveryService = mock(EmailDeliveryService.class);
        EmailQueueConsumer consumer = new EmailQueueConsumer(outboxRepository, deliveryService, queuePublisher);

        EmailOutbox sentJob = EmailOutbox.builder().id(99L).status(EmailStatus.SENT).build();
        when(outboxRepository.findById(99L)).thenReturn(Optional.of(sentJob));
        consumer.handle(Map.of("outboxId", 99L));

        EmailOutbox deadJob = EmailOutbox.builder().id(100L).status(EmailStatus.DEAD).build();
        when(outboxRepository.findById(100L)).thenReturn(Optional.of(deadJob));
        consumer.handle(Map.of("outboxId", 100L));

        verifyNoInteractions(deliveryService, queuePublisher);
    }
}
