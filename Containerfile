# Builds both images from the root, because the api is generated from api/openapi.yaml.
# Pick one with --target api or --target web.

FROM docker.io/library/maven:3.9-eclipse-temurin-25 AS api-build
WORKDIR /src
COPY api api
COPY backend backend
RUN --mount=type=cache,target=/root/.m2 mvn -q -f backend/pom.xml -DskipTests package
# Libraries apart from our own code, so an update only replaces the small part
RUN java -Djarmode=tools -jar backend/target/gym-api-0.1.0-SNAPSHOT.jar extract --destination /out \
    && mv /out/gym-api-0.1.0-SNAPSHOT.jar /out/app.jar

FROM docker.io/library/eclipse-temurin:25-jre-alpine AS api
RUN adduser -D -H gym
WORKDIR /app
COPY --from=api-build /out/lib lib
COPY --from=api-build /out/app.jar .
USER gym
ENTRYPOINT ["java", "-Xmx512m", "-jar", "app.jar"]

FROM docker.io/library/node:26-alpine AS web-build
WORKDIR /src
COPY web/package.json web/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY web .
ARG VITE_KEYCLOAK_URL
RUN npm run build

FROM docker.io/nginxinc/nginx-unprivileged:stable-alpine AS web
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /src/dist /usr/share/nginx/html
