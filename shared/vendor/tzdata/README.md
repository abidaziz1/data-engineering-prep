# Time zones

`zones.json` holds the rules of 14 time zones, so that the Python in your browser can use `zoneinfo`. That Python has no time zone database of its own.

- Source: the PyPI package `tzdata`, version 2026.6 (IANA release 2026f). Each file in the wheel is stored as base64, unchanged.
- Wheel sha256: `0a10eec6e13ef16b627fabed9a5f2ba61a62b1c67f327305f4e7e412a70b4aec`
- Zones: UTC, Asia/Singapore, Asia/Kuala_Lumpur, Asia/Kolkata, Asia/Tokyo, Asia/Dubai, Australia/Sydney, Europe/London, Europe/Berlin, Africa/Lagos, America/New_York, America/Chicago, America/Los_Angeles, America/Sao_Paulo
- Licence: the package is under the Apache License 2.0, see `LICENSE`. The zone data itself is in the public domain.

A zone that is not in this list does not exist for your code. To add one, or to update the data, take the file from a newer `tzdata` wheel, encode it, and run `node dev/practice-test.js`.
