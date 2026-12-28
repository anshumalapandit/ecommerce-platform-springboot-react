package com.ecommerce.project.service;

import com.ecommerce.project.exceptions.APIException;
import com.ecommerce.project.model.StoredProductImage;
import com.ecommerce.project.repositories.StoredProductImageRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.UUID;

@Service
public class FileServiceImpl implements FileService {
    private final StoredProductImageRepository images;

    public FileServiceImpl(StoredProductImageRepository images) {
        this.images = images;
    }

    @Override
    public String uploadImage(String path, MultipartFile file) throws IOException {
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) {
            throw new APIException("Choose a JPEG or PNG image up to 5 MB.");
        }
        BufferedImage source;
        try (var stream = file.getInputStream(); ImageInputStream input = ImageIO.createImageInputStream(stream)) {
            if (input == null) throw new APIException("Invalid image");
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new APIException("Invalid image");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input);
                String format = reader.getFormatName();
                if (!format.equalsIgnoreCase("jpeg") && !format.equalsIgnoreCase("png")) {
                    throw new APIException("Only JPEG and PNG images are supported.");
                }
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                if (pixels > 20_000_000L) throw new APIException("Image dimensions are too large.");
                source = reader.read(0);
            } finally {
                reader.dispose();
            }
        }
        double scale = Math.min(1, 1200.0 / Math.max(source.getWidth(), source.getHeight()));
        BufferedImage resized = new BufferedImage(
                Math.max(1, (int) Math.round(source.getWidth() * scale)),
                Math.max(1, (int) Math.round(source.getHeight() * scale)),
                BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = resized.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, resized.getWidth(), resized.getHeight());
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.drawImage(source, 0, 0, resized.getWidth(), resized.getHeight(), null);
        } finally {
            graphics.dispose();
        }

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        if (!ImageIO.write(resized, "jpg", bytes)) throw new APIException("Could not encode image");
        if (bytes.size() > 2_000_000) throw new APIException("Choose a smaller image.");
        String fileName = UUID.randomUUID() + ".jpg";
        images.save(new StoredProductImage(fileName, bytes.toByteArray()));
        return fileName;
    }

    @Override
    public void deleteStoredImage(String fileName) {
        if (fileName != null && images.existsById(fileName)) images.deleteById(fileName);
    }
}
