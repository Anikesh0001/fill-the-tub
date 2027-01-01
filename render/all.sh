#!/bin/bash
# Renders both views: the empty room in full, then only the tub for each water level.
B=/Users/anikesh/doeverything/.tools/Blender.app/Contents/MacOS/Blender; O=${1:-/Users/anikesh/doeverything/.tools/tub3d/out/final}; cd "$(dirname "$0")"; mkdir -p "$O"
LV=0.03,0.06,0.10,0.15,0.20,0.25,0.30,0.35,0.40,0.45,0.50,0.55,0.60,0.65,0.70,0.75,0.80,0.85,0.90,0.95,1.0
for c in tall wide; do
 $B -b -P tub.py -- --cam $c --levels 0 --samples 64 --out "$O/room" 2>&1 | grep -E "Saved|Error"
 $B -b -P tub.py -- --cam $c --levels $LV --crop --samples 40 --out "$O/w" 2>&1 | grep -E "Saved|CROP|Error"
done; echo ALLDONE
