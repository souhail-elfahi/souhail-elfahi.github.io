"""Build only from authored, finite templates. Never execute a prompt or model output.
Run with system Python, pandas and SQLite. Pass --write to replace the tested catalog.
"""
from pathlib import Path
import json
import sqlite3
import sys
import pandas as pd

target = Path(__file__).resolve().parents[2] / "src/llm/verified.json"
catalog = {}
if not __debug__:
    raise RuntimeError("Run without -O so fixtures cannot be skipped")

def sql_examples():
    for table, field in [("orders","customer_id"),("employees","department"),("sales","region"),("events","user_id")]:
        with sqlite3.connect(":memory:") as db:
            db.execute(f"CREATE TABLE {table} ({field} TEXT, amount REAL)")
            counts = {f"group_{i}":i for i in range(1,13)}
            counts["extra"] = 20
            db.executemany(f"INSERT INTO {table} VALUES (?,?)",[(g,None if i==0 else i) for g,size in counts.items() for i in range(size)])
            for op in [">",">=","<","<=","="]:
                for n in range(1,11):
                    expected = sorted((g,k) for g,k in counts.items() if {">":k>n,">=":k>=n,"<":k<n,"<=":k<=n,"=":k==n}[op])
                    for show in (False,True):
                        select = field + (", COUNT(*) AS n" if show else "")
                        sql = f"SELECT {select}\nFROM {table}\nGROUP BY {field}\nHAVING COUNT(*) {op} {n};"
                        rows = sorted(db.execute(sql))
                        assert rows == (expected if show else [(g,) for g,k in expected]), sql
                        # Store the tested template once per schema and projection.
                        key = f"{table}.{int(show)}"
                        template = sql.replace(f"{op} {n};","@;")
                        assert catalog.setdefault(key,template)==template

def frames():
    for field in ("department","region","customer_id","category"):
        df = pd.DataFrame({field:["a","a","a","b",None],"amount":[3,3,7,None,4]})
        for method in ("sum","mean","size"):
            action = ".size()" if method=="size" else '["amount"].'+("sum(min_count=1)" if method=="sum" else "mean()")
            expr = f'df.groupby("{field}", dropna=False)'+action
            got = eval(expr,{"__builtins__":{}},{"df":df})
            assert got.loc["a"] == {"sum":13,"mean":13/3,"size":3}[method]
            assert got.iloc[-1] == (1 if method=="size" else 4)
            assert got.loc["b"]==1 if method=="size" else pd.isna(got.loc["b"])
            catalog[f"pd.{field}.{method}"] = "result = "+expr
    for func,expected in [("drop_duplicates",[0,2,3,4]),("dropna",[0,1,2])]:
        expr = "df."+func+"()"
        assert eval(expr,{"__builtins__":{}},{"df":df}).index.tolist()==expected
        catalog["pd."+func] = "result = "+expr

def traces():
    for n in range(1,21):
        for f in ("sum","list","len"):
            expr = f"{f}(range({n}))"
            value = eval(expr,{"__builtins__":{}},{"range":range,"sum":sum,"list":list,"len":len})
            assert value=={"sum":n*(n-1)//2,"list":[i for i in range(n)],"len":n}[f]
            catalog[expr] = str(value)
sql_examples()
frames()
traces()
if "--write" in sys.argv:
    target.write_text(json.dumps(catalog,indent=2,sort_keys=True)+"\n",encoding="utf-8")
assert json.loads(target.read_text(encoding="utf-8"))==catalog
print("Verified 400 SQL queries, 14 pandas expressions and 60 Python traces.",pd.__version__,sqlite3.sqlite_version)
