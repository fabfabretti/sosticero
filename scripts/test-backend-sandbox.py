"""Run unittest when the sandbox blocks socket.send/recv on asyncio's wakeup socket."""
import asyncio.selector_events
import os
import runpy
import sys


def wake(loop):
    if loop._csock is not None:
        try:
            os.write(loop._csock.fileno(), b'\0')
        except OSError:
            pass


def drain(loop):
    while True:
        try:
            data = os.read(loop._ssock.fileno(), 4096)
            if not data:
                break
            loop._process_self_data(data)
        except (BlockingIOError, InterruptedError):
            break


asyncio.selector_events.BaseSelectorEventLoop._write_to_self = wake
asyncio.selector_events.BaseSelectorEventLoop._read_from_self = drain
sys.path.insert(0, os.getcwd())
runpy.run_module('unittest', run_name='__main__')
