package com.portfolio.contact;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.portfolio.exception.TooManyRequestsException;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ContactController.class)
class ContactControllerTest {

    @Autowired
    private MockMvc mvc;

    @MockBean
    private ContactService contactService;

    private static final String VALID = """
            {"name":"Asha","email":"asha@example.com","company":"Acme","message":"We have a Java backend role for you."}
            """;

    @Test
    void acceptsAValidMessage() throws Exception {
        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(VALID))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("received"));

        verify(contactService).submit(any(ContactRequest.class), anyString());
    }

    @Test
    void rejectsInvalidFieldsWithFieldErrors() throws Exception {
        String invalid = """
                {"name":"","email":"not-an-email","message":"short"}
                """;

        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(invalid))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Validation failed"))
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.email").value("Please enter a valid email"))
                .andExpect(jsonPath("$.errors.message").exists());

        verify(contactService, never()).submit(any(), anyString());
    }

    @Test
    void returns429WithRetryAfterWhenRateLimited() throws Exception {
        doThrow(new TooManyRequestsException(Duration.ofMinutes(10)))
                .when(contactService).submit(any(ContactRequest.class), anyString());

        mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(VALID))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "600"));
    }
}
