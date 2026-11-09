@echo off
REM Build configuration matching the canonical build.bat (CMAKE_BUILD_TYPE=Release).
REM Generator: Visual Studio 2022 (MSVC v143 / PlatformToolset v143).
REM Usage: configure.bat
REM   - Generates build/ (relative to this file's directory) from the ." directory.
cmake -G "Visual Studio 17 2022" -A x64 -B "%~dp0build" -S "%~dp0" -DCMAKE_BUILD_TYPE=Release