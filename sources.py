"""Feed sources for PyWire. Each source has a default topic; keyword rules in
build.py can re-file individual stories (e.g. a security post on a Python blog)."""

TOPICS = {
    "python": "Python",
    "web": "Web & APIs",
    "data": "Data & Science",
    "ai": "AI & ML",
    "agents": "LLMs & Agents",
    "mcp": "MCP",
    "security": "Security",
    "community": "Community",
}

SOURCES = [
    # Core Python
    {"name": "Python Insider", "url": "https://blog.python.org/feeds/posts/default?alt=rss", "topic": "python"},
    {"name": "PSF Blog", "url": "https://pyfound.blogspot.com/feeds/posts/default?alt=rss", "topic": "community"},
    {"name": "Real Python", "url": "https://realpython.com/atom.xml", "topic": "python"},
    {"name": "PyCoder's Weekly", "url": "https://pycoders.com/feed", "topic": "python"},
    {"name": "Planet Python", "url": "https://planetpython.org/rss20.xml", "topic": "python"},
    {"name": "Talk Python", "url": "https://talkpython.fm/episodes/rss", "topic": "community"},
    {"name": "Python Bytes", "url": "https://pythonbytes.fm/episodes/rss", "topic": "community"},
    {"name": "PyPI Blog", "url": "https://blog.pypi.org/feed_rss_created.xml", "topic": "security"},
    {"name": "Astral", "url": "https://astral.sh/blog/rss.xml", "topic": "python"},
    {"name": "CPython Releases", "url": "https://github.com/python/cpython/releases.atom", "topic": "python"},
    # Web
    {"name": "Django Weblog", "url": "https://www.djangoproject.com/rss/weblog/", "topic": "web"},
    # Data
    {"name": "Pyodide Blog", "url": "https://blog.pyodide.org/index.xml", "topic": "web"},
    {"name": "Quansight Labs", "url": "https://labs.quansight.org/rss.xml", "topic": "data"},
    {"name": "Polars Blog", "url": "https://pola.rs/rss.xml", "topic": "data"},
    # AI / ML
    {"name": "Hugging Face", "url": "https://huggingface.co/blog/feed.xml", "topic": "ai"},
    {"name": "PyTorch Blog", "url": "https://pytorch.org/blog/feed/", "topic": "ai"},
    {"name": "Google Research", "url": "https://research.google/blog/rss/", "topic": "ai"},
    {"name": "OpenAI News", "url": "https://openai.com/news/rss.xml", "topic": "agents"},
    {"name": "BAIR Blog", "url": "https://bair.berkeley.edu/blog/feed.xml", "topic": "ai"},
    {"name": "Simon Willison", "url": "https://simonwillison.net/atom/everything/", "topic": "agents"},
    {"name": "Lilian Weng", "url": "https://lilianweng.github.io/index.xml", "topic": "ai"},
    # MCP
    {"name": "MCP Python SDK", "url": "https://github.com/modelcontextprotocol/python-sdk/releases.atom", "topic": "mcp"},
    {"name": "FastMCP", "url": "https://github.com/jlowin/fastmcp/releases.atom", "topic": "mcp"},
]

# Packages tracked in the Release Radar (PyPI release feeds).
RELEASE_PACKAGES = [
    "uv", "ruff", "django", "fastapi", "flask", "pydantic", "numpy", "pandas",
    "polars", "scikit-learn", "torch", "jax", "transformers", "vllm",
    "langchain", "llama-index", "openai", "anthropic", "mcp", "fastmcp",
]
