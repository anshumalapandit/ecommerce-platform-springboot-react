package com.ecommerce.project.repositories;

import com.ecommerce.project.model.StoredProductImage;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoredProductImageRepository extends JpaRepository<StoredProductImage, String> {}
