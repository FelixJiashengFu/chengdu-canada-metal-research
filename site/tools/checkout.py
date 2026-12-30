"""Make the repository itself usable as a members-only, double-clickable download."""
from .catalog import ROOT
from .domestic import FILES
from .library import MAIN, EXTRA, PREFIX

LISTS = tuple(FILES.values())


def checkout_files(private):
    # Reuse the existing XLSX, PDFs, photos and CSV files rather than committing duplicates.
    routes = {
        'research/index.html':'site/generated/research.html',
        'market-brief.html':'site/generated/market-brief.html',
        'guide/index.html':'site/generated/guide.html',
        'assets/portal.js':'site/generated/portal.js',
        'assets/portal.css':'site/generated/portal.css',
        'assets/search-index.js':'site/generated/search-index.js',
        **{name:'site/generated/'+name.split('/')[1] for name in LISTS},
        'assets/toronto.webp':'site/assets/toronto.webp',
        'assets/toronto-small.avif':'site/assets/toronto-small.avif',
        'assets/toronto-wide.avif':'site/assets/toronto-wide.avif',
        'assets/america.webp':'site/assets/america.webp',
        'assets/welding.webp':'site/assets/welding.webp',
        'assets/brand.svg':'site/brand.svg',
        'assets/rail.webp':'site/company/assets/station/rail-joint.webp',
        'company/index.html':'site/company/index.html',
    }
    for package,rel,*_ in MAIN+EXTRA:
        path=package/rel
        name=PREFIX[package]+path.name
        routes['library/'+name]=path.relative_to(ROOT).as_posix()
    def localize(document):
        for old,new in routes.items():
            document=document.replace(old,new)
        return document
    output={'index.html':localize(private['index.html'])}
    output[routes['market-brief.html']]=private['market-brief.html'].replace('href="index.html','href="../../index.html').replace('url(assets/','url(../assets/')
    for key in ['assets/portal.js','assets/search-index.js',*LISTS]:
        output[routes[key]]=localize(private[key])
    output[routes['assets/portal.css']]=private['assets/portal.css'].replace('url(','url(../assets/')
    for key in ['research/index.html','guide/index.html']:
        output[routes[key]]=private[key].replace('href="../index.html"', 'href="../../index.html"')
    return output
