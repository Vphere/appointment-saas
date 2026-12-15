package org.vaidik.appointment;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.core.env.Environment;
import org.vaidik.appointment.service.EmailService;
import org.vaidik.appointment.service.EmailTransport;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class AppointmentSaasApplicationTests {

    @Autowired
    private ApplicationContext context;

    @Autowired
    private Environment environment;

    @Test
    void contextLoads() {
        assertThat(context.getBean(EmailService.class)).isNotNull();
        assertThat(context.getBean(EmailTransport.class)).isNotNull();

        boolean queueEnabled = "true".equalsIgnoreCase(environment.getProperty("app.email.queue.enabled"));
        if (!queueEnabled) {
            assertThat(context.getBeansOfType(ConnectionFactory.class)).isEmpty();
        }
    }

}
