cmake_minimum_required(VERSION 3.15)
project(ldispout CXX)
# Spout2 SDK (https://github.com/leadedge/Spout2) — alleen de DirectX 11 sender-onderdelen
set(S ${SPOUT2_DIR}/SPOUTSDK)
add_library(ldispout SHARED
  ldispout.cpp
  ${S}/SpoutDirectX/SpoutDX/SpoutDX.cpp
  ${S}/SpoutGL/SpoutCopy.cpp
  ${S}/SpoutGL/SpoutDirectX.cpp
  ${S}/SpoutGL/SpoutFrameCount.cpp
  ${S}/SpoutGL/SpoutSenderNames.cpp
  ${S}/SpoutGL/SpoutSharedMemory.cpp
  ${S}/SpoutGL/SpoutUtils.cpp)
target_include_directories(ldispout PRIVATE ${S}/SpoutDirectX/SpoutDX ${S}/SpoutGL)
target_compile_definitions(ldispout PRIVATE _WINDOWS)
set_property(TARGET ldispout PROPERTY MSVC_RUNTIME_LIBRARY "MultiThreaded")
target_link_libraries(ldispout PRIVATE d3d11 dxgi winmm shlwapi version comctl32 psapi)
