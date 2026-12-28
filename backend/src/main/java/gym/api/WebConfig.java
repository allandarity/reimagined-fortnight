package gym.api;

import java.time.DateTimeException;
import java.time.LocalDate;
import org.springframework.context.annotation.Configuration;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Refuses what the contract has no room for, and Spring would let through. */
@Configuration
class WebConfig implements WebMvcConfigurer {

    @Override
    public void addFormatters(FormatterRegistry registry) {
        registry.addFormatterForFieldType(LocalDate.class, (date, locale) -> date.toString(),
                (text, locale) -> date(text));
    }

    /** Years have four digits. Others can't be stored, or come back as another year. */
    private static LocalDate date(String text) {
        LocalDate date = LocalDate.parse(text);
        if (date.getYear() < 1 || date.getYear() > 9999) {
            throw new DateTimeException("Not a year of four digits: " + text);
        }
        return date;
    }
}
