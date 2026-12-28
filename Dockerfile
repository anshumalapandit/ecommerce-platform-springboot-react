FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml maven-settings.xml ./
COPY src ./src
RUN mvn -B -s maven-settings.xml -DskipTests package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /build/target/my-cart-0.0.1-SNAPSHOT.jar app.jar
COPY images ./images
EXPOSE 5000
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=65.0", "-jar", "/app/app.jar"]