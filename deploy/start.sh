#!/bin/sh
set -eu
umask 077
export ASPNETCORE_HTTP_PORTS="${PORT:-8080}"
# Новый том хостинга может принадлежать root. Сам сервер работает от имени app.
if [ "$(id -u)" = 0 ]; then
    chown app:app /app/App_Data
    export HOME=/home/app
    exec setpriv --reuid=app --regid=app --clear-groups --no-new-privs dotnet RedditClone.API.dll
fi
exec dotnet RedditClone.API.dll
