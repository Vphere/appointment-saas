package org.vaidik.appointment.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.AmqpAdmin;
import org.springframework.amqp.rabbit.annotation.RabbitListenerAnnotationBeanPostProcessor;
import org.springframework.amqp.rabbit.config.ContainerCustomizer;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitAdmin;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration;
import org.springframework.boot.autoconfigure.amqp.RabbitProperties;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceTransactionManagerAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.autoconfigure.security.oauth2.client.OAuth2ClientAutoConfiguration;
import org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.vaidik.appointment.repository.EmailOutboxRepository;
import org.vaidik.appointment.service.BrevoEmailSender;
import org.vaidik.appointment.service.EmailDeliveryService;
import org.vaidik.appointment.service.EmailQueueConsumer;
import org.vaidik.appointment.service.EmailQueuePublisher;
import org.vaidik.appointment.service.EmailService;
import org.vaidik.appointment.service.EmailTransport;
import org.vaidik.appointment.service.SmtpEmailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class RabbitMQConditionalConfigTest {

    @Configuration
    @EnableAutoConfiguration(exclude = {
            DataSourceAutoConfiguration.class,
            DataSourceTransactionManagerAutoConfiguration.class,
            HibernateJpaAutoConfiguration.class,
            SecurityAutoConfiguration.class,
            OAuth2ClientAutoConfiguration.class
    })
    static class TestAutoConfig {
    }

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withUserConfiguration(
                    TestAutoConfig.class,
                    RabbitMQConfig.class,
                    EmailQueuePublisher.class,
                    EmailQueueConsumer.class,
                    EmailDeliveryService.class,
                    EmailService.class,
                    BrevoEmailSender.class,
                    SmtpEmailSender.class
            )
            .withBean(EmailOutboxRepository.class, () -> mock(EmailOutboxRepository.class))
            .withBean(ObjectMapper.class, ObjectMapper::new)
            .withBean(JavaMailSender.class, () -> mock(JavaMailSender.class))
            .withPropertyValues(
                    "app.frontend.url=https://bookease.example.com",
                    "app.mail.from-address=noreply@example.com",
                    "app.mail.from-name=BookEase"
            );

    @Test
    void whenQueueDisabled_rabbitBeansAndAutoConfigAreAbsentAndBrevoIsActive() {
        contextRunner
                .withPropertyValues(
                        "app.email.queue.enabled=false",
                        "app.mail.provider=brevo",
                        "brevo.api-key=test-brevo-key"
                )
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).doesNotHaveBean(RabbitAutoConfiguration.class);
                    assertThat(context).doesNotHaveBean(RabbitMQConfig.class);
                    assertThat(context).doesNotHaveBean(ConnectionFactory.class);
                    assertThat(context).doesNotHaveBean(RabbitTemplate.class);
                    assertThat(context).doesNotHaveBean(AmqpAdmin.class);
                    assertThat(context).doesNotHaveBean(EmailQueuePublisher.class);
                    assertThat(context).doesNotHaveBean(EmailQueueConsumer.class);
                    assertThat(context).doesNotHaveBean(RabbitListenerEndpointRegistry.class);
                    assertThat(context).doesNotHaveBean(RabbitListenerAnnotationBeanPostProcessor.class);

                    assertThat(context).hasSingleBean(EmailTransport.class);
                    assertThat(context).hasSingleBean(BrevoEmailSender.class);
                    assertThat(context).doesNotHaveBean(SmtpEmailSender.class);
                    assertThat(context).hasSingleBean(EmailService.class);
                });
    }

    @Test
    void whenQueueFlagMissing_defaultsToDisabled() {
        contextRunner
                .withPropertyValues(
                        "app.mail.provider=brevo",
                        "brevo.api-key=test-brevo-key"
                )
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).doesNotHaveBean(RabbitAutoConfiguration.class);
                    assertThat(context).doesNotHaveBean(ConnectionFactory.class);
                    assertThat(context).doesNotHaveBean(EmailQueuePublisher.class);
                    assertThat(context).doesNotHaveBean(EmailQueueConsumer.class);
                    assertThat(context).hasSingleBean(BrevoEmailSender.class);
                });
    }

    @Test
    void whenQueueEnabledWithEnvProperties_rabbitBeansBindHostPortCredentialsVhostAndSsl() {
        contextRunner
                .withPropertyValues(
                        "app.email.queue.enabled=true",
                        "app.mail.provider=brevo",
                        "brevo.api-key=test-brevo-key",
                        "spring.rabbitmq.host=deleted-cloudamqp.invalid",
                        "spring.rabbitmq.port=5671",
                        "spring.rabbitmq.username=rmq_user",
                        "spring.rabbitmq.password=rmq_pass",
                        "spring.rabbitmq.virtual-host=rmq_vhost",
                        "spring.rabbitmq.ssl.enabled=true",
                        "spring.rabbitmq.listener.simple.auto-startup=false"
                )
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).hasSingleBean(RabbitMQConfig.class);
                    assertThat(context).hasSingleBean(ConnectionFactory.class);
                    assertThat(context).hasSingleBean(RabbitTemplate.class);
                    assertThat(context).hasSingleBean(RabbitAdmin.class);
                    assertThat(context).hasSingleBean(EmailQueuePublisher.class);
                    assertThat(context).hasSingleBean(EmailQueueConsumer.class);
                    assertThat(context).hasSingleBean(ContainerCustomizer.class);

                    RabbitProperties props = context.getBean(RabbitProperties.class);
                    assertThat(props.getHost()).isEqualTo("deleted-cloudamqp.invalid");
                    assertThat(props.getPort()).isEqualTo(5671);
                    assertThat(props.getUsername()).isEqualTo("rmq_user");
                    assertThat(props.getPassword()).isEqualTo("rmq_pass");
                    assertThat(props.getVirtualHost()).isEqualTo("rmq_vhost");
                    assertThat(props.getSsl().determineEnabled()).isTrue();

                    CachingConnectionFactory ccf = context.getBean(CachingConnectionFactory.class);
                    assertThat(ccf.getHost()).isEqualTo("deleted-cloudamqp.invalid");
                    assertThat(ccf.getPort()).isEqualTo(5671);
                    assertThat(ccf.getUsername()).isEqualTo("rmq_user");
                    assertThat(ccf.getVirtualHost()).isEqualTo("rmq_vhost");
                });
    }
}
