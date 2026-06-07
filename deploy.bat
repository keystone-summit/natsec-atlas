@echo off
REM ============================================================
REM  NatSec Atlas (Keystone Summit) — deploy to Vercel prod.
REM  Reads VERCEL_TOKEN from the environment and passes --token
REM  so it never triggers a browser OAuth prompt.
REM  Personal Vercel account (apt2023@pm.me / "John's projects").
REM ============================================================
cd /d "%~dp0"

if not defined VERCEL_TOKEN (
  echo ERROR: set VERCEL_TOKEN before running ^(personal Vercel token^).
  exit /b 1
)

echo === Deploying NatSec Atlas to Vercel production ===
call vercel --prod --yes --token %VERCEL_TOKEN%
echo.
echo Done.
