package org.vaidik.appointment.config;

import org.springframework.boot.autoconfigure.AutoConfigurationImportFilter;
import org.springframework.boot.autoconfigure.AutoConfigurationMetadata;
import org.springframework.context.EnvironmentAware;
import org.springframework.core.env.Environment;

/**
 * Excludes Spring Boot's RabbitMQ auto-configuration unless {@code app.email.queue.enabled=true}
 * (or {@code EMAIL_QUEUE_ENABLED=true}), preventing ConnectionFactory, RabbitAdmin, and
 * RabbitListener infrastructure from initializing or attempting broker connections when disabled.
 */
public class RabbitMQAutoConfigurationFilter implements AutoConfigurationImportFilter, EnvironmentAware {

    private static final String RABBIT_AUTO_CONFIG =
            "org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration";

    private Environment environment;

    @Override
    public void setEnvironment(Environment environment) {
        this.environment = environment;
    }

    @Override
    public boolean[] match(String[] autoConfigurationClasses, AutoConfigurationMetadata autoConfigurationMetadata) {
        boolean queueEnabled = isQueueEnabled();
        boolean[] matches = new boolean[autoConfigurationClasses.length];
        for (int i = 0; i < autoConfigurationClasses.length; i++) {
            String candidate = autoConfigurationClasses[i];
            matches[i] = candidate != null && (queueEnabled || !RABBIT_AUTO_CONFIG.equals(candidate));
        }
        return matches;
    }

    private boolean isQueueEnabled() {
        if (environment == null) {
            return false;
        }
        String value = environment.getProperty("app.email.queue.enabled");
        if (value == null) {
            value = environment.getProperty("EMAIL_QUEUE_ENABLED");
        }
        return "true".equalsIgnoreCase(value != null ? value.trim() : null);
    }
}
