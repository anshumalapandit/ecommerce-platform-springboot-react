package com.ecommerce.project.ai;

import com.ecommerce.project.exceptions.APIException;
import com.ecommerce.project.exceptions.MyGlobalExceptionHandler;
import com.ecommerce.project.model.Category;
import com.ecommerce.project.repositories.CategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Optional;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ListingDescriptionTests {
    private AiGateway ai;
    private CategoryRepository categories;
    private ListingDescriptionService service;
    private MockMvc mvc;

    @BeforeEach
    void setup() {
        ai = mock(AiGateway.class);
        categories = mock(CategoryRepository.class);
        when(categories.findById(1L)).thenReturn(Optional.of(new Category(1L, "Makeup", null)));
        service = new ListingDescriptionService(ai, categories);
        mvc = MockMvcBuilders.standaloneSetup(new ListingDescriptionController(service))
                .setControllerAdvice(new MyGlobalExceptionHandler()).build();
    }

    @Test
    void generatesDraftFromProvidedProductFactsWithoutSavingAnything() throws Exception {
        when(ai.generate(anyString(), anyString(), isNull())).thenReturn("""
                {"descriptions":["Add a pop of red with this matte lipstick.","A refined red shade with a matte finish.","Make your everyday makeup look your own with a red matte lipstick."]}
                """);
        mvc.perform(multipart("/api/seller/ai/description")
                        .param("productName", "Red Lipstick")
                        .param("categoryId", "1")
                        .param("notes", "Matte finish"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.description").value("Add a pop of red with this matte lipstick."))
                .andExpect(jsonPath("$.descriptions.length()").value(3))
                .andExpect(jsonPath("$.descriptions[2]").value("Make your everyday makeup look your own with a red matte lipstick."));
        verify(ai).generate(contains("Do not invent"),
                argThat(prompt -> prompt.contains("Red Lipstick") && prompt.contains("Makeup") &&
                        prompt.contains("Matte finish") && !prompt.contains("password")), isNull());
        verify(categories).findById(1L);
        verifyNoMoreInteractions(categories);
    }

    @Test
    void missingAiReturnsRecoverableError() throws Exception {
        when(ai.generate(anyString(), anyString(), isNull())).thenThrow(new AiUnavailableException("AI unavailable."));
        mvc.perform(multipart("/api/admin/ai/description")
                        .param("productName", "Red Lipstick")
                        .param("categoryId", "1"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("unchanged")));
    }

    @Test
    void rejectsInvalidTitleCategoryOrLongDescriptionWithoutCallingAi() {
        assertThrows(APIException.class, () -> service.generate("", 1L, "", null));
        assertThrows(APIException.class, () -> service.generate("Lipstick", 99L, "", null));
        assertThrows(APIException.class, () -> service.generate("Lipstick", 1L, "x".repeat(256), null));
        verifyNoInteractions(ai);
    }

    @Test
    void rejectsUnusableGeneratedDescription() {
        when(ai.generate(anyString(), anyString(), isNull())).thenReturn("{\"descriptions\":[\"" + "x".repeat(256) + "\"]}");
        assertThrows(APIException.class, () -> service.generate("Lipstick", 1L, "", null));
    }

    @Test
    void validatesPhotoBeforeAiAndStripsAppendedMetadata() throws Exception {
        MockMultipartFile spoof = new MockMultipartFile("image", "photo.jpg", "image/jpeg",
                "not-a-jpeg".getBytes());
        assertThrows(APIException.class, () -> service.generate("Lipstick", 1L, "", spoof));
        verifyNoInteractions(ai);

        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        assertTrue(ImageIO.write(image, "jpg", bytes));
        bytes.write("PRIVATE-APPENDED-METADATA".getBytes());
        MockMultipartFile file = new MockMultipartFile("image", "photo.jpg", "image/jpeg", bytes.toByteArray());
        when(ai.generate(anyString(), anyString(), any(byte[].class))).thenReturn("{\"descriptions\":[\"A compact red lipstick.\"]}");
        assertEquals(List.of("A compact red lipstick."), service.generate("Lipstick", 1L, "", file));
        verify(ai).generate(anyString(), contains("image attached: yes"),
                argThat(encoded -> encoded.length > 0 && !new String(encoded, java.nio.charset.StandardCharsets.ISO_8859_1).contains("PRIVATE-APPENDED-METADATA")));
    }
}
