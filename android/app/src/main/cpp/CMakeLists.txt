cmake_minimum_required(VERSION 3.22.1)
project("heropals_security")

add_library(
    heropals_security
    SHARED
    security_core.cpp
)

find_library(log-lib log)

target_link_libraries(
    heropals_security
    ${log-lib}
)
