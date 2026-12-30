"""Build isolated public or members-only static sites. No network or third-party packages."""
from argparse import ArgumentParser
from pathlib import Path
from tools.catalog import SITE, GUIDE, REPORT, pages, read
from tools.company import standalone, ROOT as COMPANY
from tools.library import build_library
from tools.markets import assets
from tools.brief import brief
from tools.readers import guide_reader, study_reader
from tools import america, domestic, kaiti


REPO='https://github.com/FelixJiashengFu/chengdu-canada-metal-research'


def shared():
    return {
        '.nojekyll': b'',
        'assets/brand.svg': (SITE/'brand.svg').read_bytes(),
        'assets/portal.css': read(SITE/'portal.css')+'\n'+read(SITE/'responsive.css'),
        **{'assets/'+name+'.webp': (SITE/'assets'/f'{name}.webp').read_bytes()
           for name in ['toronto','profiles','welding','station','america','china']},
        **{f'assets/{name}.avif': (SITE/'assets'/f'{name}.avif').read_bytes()
           for name in ['toronto-small','toronto-wide','america-small','america-wide','china','station-card','toronto-card','america-card']},
    }


def private_site():
    out=shared()|kaiti.files(kaiti.OFFLINE)
    study=read(REPORT/'index.html')
    downloads,more=build_library(out)
    china,lists=domestic.sections(REPO)
    out.update(lists)
    out['index.html'],out['assets/search-index.js']=pages(study,downloads,more,china)
    out['market-brief.html']=brief(edition='private')
    out['assets/portal.js']='\n'.join(read(SITE/key) for key in ['views.js','feature.js','portal.js','search.js','explore-data.js','explore.js'])
    out['assets/portal.css']=kaiti.css(kaiti.OFFLINE)+out['assets/portal.css']+'\n'+read(SITE/'explore.css')+assets('css')+domestic.assets('css')+america.assets('css')+'\n'+read(SITE/'views.css')
    out['assets/portal.js']+=assets('js')+domestic.assets('js')+america.assets('js')
    out['assets/rail.webp']=(COMPANY/'assets/station/rail-joint.webp').read_bytes()
    out['research/index.html']=study_reader(study)
    out['guide/index.html']=guide_reader(read(GUIDE/'index.html'))
    out['company/index.html']=standalone()
    return out


def save(out, directory):
    if directory.exists() and any(directory.iterdir()):
        raise ValueError('Use a new or empty output directory to keep builds separate.')
    for name,content in out.items():
        path=directory/name
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as handle:
            handle.write(content if isinstance(content,bytes) else content.encode('utf-8'))
    print(len(out),'files written to',directory)


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--edition',choices=['production','public','private','company','checkout'],required=True)
    args=parser.parse_args()
    if args.edition=='production':
        from tools.production import production_site
        files=production_site(shared())
    elif args.edition=='public':
        from tools.overview import public_site
        files=public_site(shared())
    elif args.edition=='company':
        files={'index.html':standalone(),'.nojekyll':b''}
    elif args.edition=='checkout':
        from tools.checkout import checkout_files
        files=checkout_files(private_site())
    else:
        files=private_site()
    save(files,args.out)
