#!/usr/bin/env python3
"""Turns the service's android:priority into android:foregroundServiceType inside a built APK.

The Android 6 command-line tools don't know foregroundServiceType (added in Android 10). Only the
attribute's number in the compiled manifest changes. See the note in AndroidManifest.xml."""
import struct, sys, zipfile, shutil, os

PRIORITY, SERVICE_TYPE = 0x0101001C, 0x01010599
path = sys.argv[1]
with zipfile.ZipFile(path) as z:
    parts = [(i, z.read(i)) for i in z.infolist()]
out = path + '.new'
done = 0
with zipfile.ZipFile(out, 'w') as z:
    for info, data in parts:
        if info.filename == 'AndroidManifest.xml':
            data = bytearray(data)
            at = 8 + struct.unpack_from('<I', data, 12)[0]  # skip the file header and the text pool
            kind, _, size = struct.unpack_from('<HHI', data, at)
            assert kind == 0x0180, 'unexpected manifest layout'
            for p in range(at + 8, at + size, 4):
                if struct.unpack_from('<I', data, p)[0] == PRIORITY:
                    struct.pack_into('<I', data, p, SERVICE_TYPE)
                    done += 1
            data = bytes(data)
        z.writestr(info, data)
assert done == 1, 'android:priority should be used exactly once, on the service'
os.replace(out, path)
