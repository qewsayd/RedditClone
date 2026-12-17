FROM node:22-bookworm-slim AS client
WORKDIR /client
COPY src/RedditClone.Client/package.json src/RedditClone.Client/package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY src/RedditClone.Client/index.html src/RedditClone.Client/vite.config.js ./
COPY src/RedditClone.Client/src/ ./src/
COPY src/RedditClone.Client/public/ ./public/
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:8.0-bookworm-slim AS server
WORKDIR /server
COPY src/RedditClone.API/RedditClone.API.csproj ./
RUN dotnet restore
COPY src/RedditClone.API/Program.cs src/RedditClone.API/appsettings.json ./
COPY src/RedditClone.API/Controllers/ ./Controllers/
COPY src/RedditClone.API/Data/ ./Data/
COPY src/RedditClone.API/Models/ ./Models/
RUN dotnet publish -c Release --no-restore -o /out -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0-bookworm-slim
WORKDIR /app
ENV ASPNETCORE_ENVIRONMENT=Production
RUN command -v setpriv && mkdir -p /app/App_Data && chown app:app /app/App_Data
COPY --from=server /out/ ./
COPY --from=client /client/dist/ ./wwwroot/
COPY deploy/start.sh ./
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "/app/start.sh"]
