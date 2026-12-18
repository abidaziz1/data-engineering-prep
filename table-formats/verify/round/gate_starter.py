import json
import os
import re


def read_log(log_dir, version=None):
    # Return {'version': ..., 'files': [...], 'rows': ..., 'columns': [...]}
    # for the table at that version. None means the newest version.
    raise NotImplementedError
