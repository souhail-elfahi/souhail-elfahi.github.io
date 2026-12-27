"""Evaluate strictly bounded snippets. No imports, attributes, comprehensions, writes or arbitrary calls."""
import ast, json, sqlite3, sys, re

def check(kind, answer):
    source = re.search(r'\x60{3}(?:py(?:thon)?|sql)?\s*([\s\S]*?)\x60{3}',answer,re.I)
    code = source[1] if source else answer
    if len(code)>1000: return False
    if kind in ('sum','count','join','rank'):
        with sqlite3.connect(':memory:') as db:
            db.executescript('''CREATE TABLE orders(customer_id, amount);
            INSERT INTO orders VALUES(1,80),(1,30),(2,100),(3,99),(4,160),(4,-10),(5,NULL);
            CREATE TABLE employees(department);
            INSERT INTO employees VALUES('a'),('b'),('b'),('a'),('a'),('c'),('c'),('c'),('c');
            CREATE TABLE customers(id,name);
            INSERT INTO customers VALUES(1,'Ada'),(2,'Mo');''')
            if not re.match(r'\s*SELECT\b',code,re.I) or re.search(r'\b(?:attach|pragma|load_extension|randomblob|zeroblob|printf|format|sqlite_master|sqlite_schema)\b',code,re.I): return False
            if kind in ('sum','count') and not re.search(r'group\s+by.*having',code,re.I|re.S): return False
            db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH,8192)
            db.set_progress_handler(lambda:1,10000)
            got = db.execute(code).fetchmany(12)
            expected = {'sum':[(1,110),(4,150)],'count':[('a',3),('c',4)],
                        'join':[('Ada',30),('Ada',80),('Mo',100)], 'rank':[(1,80,1),(1,30,2),(2,100,1),(3,99,1),(4,160,1),(4,-10,2),(5,None,1)]}[kind]
            return sorted(got) == sorted(expected)
    module = ast.parse(code)
    allowed = (ast.Module,ast.FunctionDef,ast.arguments,ast.arg,ast.Name,ast.Return,ast.Assign,ast.Call,ast.Load,ast.Store,
               ast.IfExp,ast.Compare,ast.GtE,ast.Lt,ast.Gt,ast.Eq,ast.USub,ast.UnaryOp,ast.Subscript,ast.Constant,ast.Attribute,ast.If,ast.keyword)
    names = dict(sorted=sorted,set=set,len=len,list=list,dict=dict)
    for x in ast.walk(module):
        if not isinstance(x,allowed): return False
        if isinstance(x,ast.Call) and not (isinstance(x.func,ast.Name) and x.func.id in names or isinstance(x.func,ast.Attribute) and x.func.attr=='fromkeys'): return False
        if isinstance(x,ast.Attribute) and not (x.attr=='fromkeys' and isinstance(x.value,ast.Name) and x.value.id=='dict'): return False
    if len(module.body)!=1 or not isinstance(module.body[0],ast.FunctionDef) or module.body[0].decorator_list: return False
    ns = {'__builtins__':names}
    exec(compile(module,'<fixture>','exec'),ns)
    if kind=='second':
        fn=ns['second_largest']
        return all(fn(xs)==ans for xs,ans in [([],None),([4],None),([4,4],None),([5,3,5,1],3),([-5,-1,-3],-3),([1,0,9,4,9],4)])
    if kind=='dedupe': return ns['dedupe']([3,5,3,4,5])==[3,5,4] and ns['dedupe']([])==[]
    return False

if __name__=='__main__':
    try: print('PASS' if check(sys.argv[1],sys.stdin.buffer.read().decode('utf8')) else 'FAIL')
    except (ValueError,SyntaxError,KeyError,AttributeError,TypeError,IndexError,sqlite3.Error,NameError): print('FAIL')
