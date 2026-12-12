"""Shared by the programs of the modeling course: the made-up Brewline source system, built in DuckDB from fixed rules (no random numbers),
and the named statements of a .sql file. Each program starts from a fresh in-memory database, so no program depends on another one."""
import pathlib
import re

import duckdb

HERE = pathlib.Path(__file__).resolve().parent


def statements(name):
    """The statements of a .sql file, by name: a line '-- name: x' starts the statement called x."""
    text = (HERE / name).read_text()
    out = {}
    for m in re.finditer(r'^-- name: (\S+)\n(.*?)(?=^-- name: |\Z)', text, re.S | re.M):
        out[m.group(1)] = m.group(2).strip()
    return out


def connect(*also):
    """A fresh database with the source tables, and the statements of any other .sql file run in order."""
    con = duckdb.connect(':memory:')
    for sql in statements('source.sql').values():
        con.execute(sql)
    for name in also:
        for sql in statements(name).values():
            con.execute(sql)
    return con


def show(con, sql, n=None):
    """Rows of a query as a list of tuples."""
    rows = con.execute(sql).fetchall()
    return rows if n is None else rows[:n]


def money(cents):
    return '{:,.2f}'.format(cents / 100)
