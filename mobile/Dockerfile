FROM eclipse-temurin:17-jdk AS jdk

FROM node:22-bookworm AS build
COPY --from=jdk /opt/java/openjdk /opt/java/openjdk

ENV JAVA_HOME=/opt/java/openjdk \
    ANDROID_HOME=/opt/android-sdk \
    CI=1 \
    EXPO_NO_TELEMETRY=1
ENV PATH="${JAVA_HOME}/bin:${ANDROID_HOME}/cmdline-tools/latest/bin:${PATH}"

RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/* \
    && curl --fail --silent --show-error --location \
      https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip \
      --output /tmp/android-tools.zip \
    && unzip -q /tmp/android-tools.zip -d /tmp/android-tools \
    && mkdir -p "${ANDROID_HOME}/cmdline-tools" \
    && mv /tmp/android-tools/cmdline-tools "${ANDROID_HOME}/cmdline-tools/latest" \
    && rm -rf /tmp/android-tools /tmp/android-tools.zip \
    && yes | sdkmanager --licenses > /dev/null \
    && sdkmanager "platforms;android-36" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.22.1"

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY Account.js App.js app.json index.js server.js ./
COPY plugins ./plugins
RUN npx --no-install expo prebuild --platform android --no-install \
    && cd android \
    && ./gradlew --no-daemon :app:assembleRelease \
    && "${ANDROID_HOME}/build-tools/36.0.0/apksigner" verify app/build/outputs/apk/release/app-release.apk

FROM alpine:3.22
COPY --from=build /app/android/app/build/outputs/apk/release/app-release.apk /opt/area/client.apk
CMD ["sh", "-ec", "tmp=$(mktemp /apk/.client.apk.XXXXXX); trap 'rm -f \"$tmp\"' EXIT; cp /opt/area/client.apk \"$tmp\"; chmod 644 \"$tmp\"; mv -f \"$tmp\" /apk/client.apk"]
