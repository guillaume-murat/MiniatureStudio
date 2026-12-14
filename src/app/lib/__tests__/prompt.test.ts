import { describe, expect, it } from 'vitest';
import { brandWeightLine, buildEditPrompt, buildFaceFixPrompt, buildGenerationPrompt, buildHealPrompt, identityLine, buildOutpaintPrompt, buildRegionEditPrompt, buildRemovePrompt, buildUpscalePrompt, colorsLine, DEFAULT_PROMPT_OPTIONS, describeImages, formatLine, imagesHeader, marginLine, outputRatio, priorityLine, qualityLine, sceneLine, sketchLine, sketchRenderLine, textLine, titleLine, titlePreviewLine, titleZoneLine } from '../prompt';

const base = { lang: 'fr' as const, brief: 'Une développeuse sur Mars', aspectRatio: '16:9' as const, roles: [] };

describe('option previews', () => {
  it('shows the text sent for the brand weight', () => {
    expect(colorsLine('fr', ['#ff0000'], 'dominant')).toContain(brandWeightLine('fr', 'dominant'));
  });
});

describe('identityLine', () => {
  const alex = { kind: 'persona', name: 'Alex' } as const;
  const ines = { kind: 'persona', name: 'Inès' } as const;

  it('names the featured person with the numbers of their photos', () => {
    const line = identityLine('fr', [ines, ines, ines, { kind: 'reference' }]);
    expect(line).toContain('La personne mise en avant est Inès (images 1–3).');
    expect(line).toContain('même personne, immédiatement reconnaissable');
    expect(line).toContain('Seule l’expression change');
  });

  it('names every person when there are several', () => {
    const line = identityLine('fr', [ines, ines, alex]);
    expect(line).toContain('Les personnes mises en avant sont Inès (images 1–2) et Alex (image 3).');
    expect(identityLine('en', [ines, alex])).toContain('The featured people are Inès (image 1) and Alex (image 2).');
  });

  it('adds nothing without photos of people', () => {
    expect(identityLine('fr', [{ kind: 'reference' }])).toBe('');
  });

  it('comes right after the scene', () => {
    const p = buildGenerationPrompt({ ...base, roles: [ines] });
    expect(p.indexOf(identityLine('fr', [ines]))).toBeGreaterThan(p.indexOf(sceneLine('fr', base.brief)));
    expect(p.indexOf(identityLine('fr', [ines]))).toBeLessThan(p.indexOf(textLine('fr')));
  });
});

describe('photos of a person', () => {
  it('keep the face when the expression changes', () => {
    const [line] = describeImages('fr', [{ kind: 'persona', name: 'Alex' }]);
    expect(line).toContain('même si son expression change');
    expect(buildEditPrompt('en', 'x', [{ kind: 'persona', name: 'Alex' }])).toContain('even if the expression changes');
  });
});

describe('buildFaceFixPrompt', () => {
  const ines = { kind: 'persona', name: 'Inès', description: 'lunettes rondes' } as const;

  it('draws the person of the photos where the face was blurred', () => {
    const p = buildFaceFixPrompt('fr', [ines, ines]);
    expect(p).toContain('un visage y a été flouté');
    expect(p).toContain('le visage d’Inès (images 3–4)');
    expect(p).toContain('viennent uniquement des photos');
    expect(p).toContain('- Images 3–4 : photos d’Inès (lunettes rondes).');
    expect(buildFaceFixPrompt('en', [ines])).toContain('the face of Inès (image 3)');
  });

  it('never asks to keep the former face, which the model then copied', () => {
    expect(buildFaceFixPrompt('fr', [ines])).not.toContain('Respecte exactement le style environnant');
  });
});

describe('outputRatio', () => {
  it('keeps the two formats and falls back to 16:9 for the others', () => {
    expect(outputRatio('9:16')).toBe('9:16');
    expect(outputRatio('16:9')).toBe('16:9');
    expect(outputRatio('4:3')).toBe('16:9');
    expect(outputRatio('1:1')).toBe('16:9');
    expect(outputRatio(undefined)).toBe('16:9');
  });
});

describe('buildGenerationPrompt', () => {
  it('is made of the lines shown in the brief panel', () => {
    const p = buildGenerationPrompt({ ...base, videoTitle: 'Mars', colors: ['#ff0000'] });
    for (const line of [formatLine('fr', '16:9'), titleLine('fr', 'Mars'), textLine('fr'), titleZoneLine('fr'), colorsLine('fr', ['#ff0000'])]) {
      expect(p).toContain(line);
    }
    expect([titleLine('fr', ' '), colorsLine('fr', [])]).toEqual(['', '']);
  });

  it('lets the scene alone say what the image looks like: no art direction line', () => {
    const scene = 'Un chef face à un robot\n\n- Composition divisée en deux\n- La personne mise en avant à gauche';
    for (const roles of [[], [{ kind: 'persona', name: 'Alex' }]] as const) {
      const p = buildGenerationPrompt({ ...base, brief: scene, roles: [...roles] });
      expect(p).not.toMatch(/Direction artistique|direction artistique/);
      expect(p).not.toContain('Aucune photo de personne');
      expect(p).toContain(`Scène :\n${scene}`);
    }
    expect(buildGenerationPrompt({ ...base, lang: 'en' })).not.toMatch(/Art direction|art direction/);
  });

  it('starts a scene of several lines on the line after its heading', () => {
    expect(sceneLine('fr', '- Gros plan\n- Fond saturé')).toBe('Scène :\n- Gros plan\n- Fond saturé');
    expect(sceneLine('fr', 'Un chef\n\n- Gros plan')).toBe('Scène :\nUn chef\n\n- Gros plan');
    expect(sceneLine('en', ' A chef ')).toBe('Scene: A chef');
  });

  it('sends nothing beyond the blocks shown in the brief panel', () => {
    const roles = [{ kind: 'persona', name: 'Alex' }, { kind: 'reference' }] as const;
    let p = buildGenerationPrompt({ ...base, roles: [...roles], videoTitle: 'Mars', colors: ['#ff0000'] });
    const shown = [formatLine('fr', '16:9'), titleLine('fr', 'Mars'), sceneLine('fr', base.brief), identityLine('fr', [...roles]), textLine('fr'), titleZoneLine('fr'), imagesHeader('fr'), ...describeImages('fr', [...roles]), colorsLine('fr', ['#ff0000']), qualityLine('fr'), marginLine('fr'), priorityLine('fr')];
    for (const block of shown) {
      expect(p).toContain(block);
      p = p.replace(block, '');
    }
    expect(p.trim()).toBe('');
  });

  it('always asks for an efficient thumbnail', () => {
    expect(buildGenerationPrompt(base)).toContain(qualityLine('fr'));
    expect(qualityLine('fr')).toContain('sur youtube version mobile');
  });

  it('asks for margins rather than a centred subject', () => {
    const p = buildGenerationPrompt(base);
    expect(p).not.toContain('centraux');
    expect(p).toContain('Garde le coin bas droit libre');
  });

  it('follows the advanced options', () => {
    const options = { ...DEFAULT_PROMPT_OPTIONS, text: 'style', titleZone: 'none', brandWeight: 'dominant' } as const;
    const p = buildGenerationPrompt({ ...base, colors: ['#ff0000'], options });
    expect(p).toContain('uniquement les éléments courts');
    expect(p).not.toContain('zone dégagée');
    expect(p).toContain('couleurs dominantes de l’image');
    expect(p).not.toContain('point focal');
  });

  it('places the title area where asked, or nowhere', () => {
    expect(titleZoneLine('fr', 'top-left')).toContain('en haut à gauche');
    expect(titleZoneLine('fr', 'center')).toContain('au centre');
    expect(titleZoneLine('fr', 'bottom-right')).toContain('au-dessus du coin où s’affiche la durée');
    expect(titleZoneLine('fr', 'none')).toBe('');
  });

  it('states the format and the scene', () => {
    const p = buildGenerationPrompt(base);
    expect(p).toMatch(/^Génère une miniature de vidéo YouTube au format 16:9\./);
    expect(p).toContain('Scène : Une développeuse sur Mars');
  });

  it('keeps text out of the image and reserves no room for it unless asked', () => {
    const p = buildGenerationPrompt(base);
    expect(p).toContain('aucune lettre, aucun chiffre, légende ni filigrane');
    expect(p).not.toContain('zone dégagée');
    const options = { ...DEFAULT_PROMPT_OPTIONS, titleZone: 'top' } as const;
    expect(buildGenerationPrompt({ ...base, options })).toContain('zone dégagée et épurée en haut pour l’accueillir');
  });

  it('previews the title block without a title but sends nothing', () => {
    expect(titlePreviewLine('fr', ' ')).toContain('[titre de la vidéo]');
    expect(titlePreviewLine('fr', 'Mars')).toBe(titleLine('fr', 'Mars'));
    expect(buildGenerationPrompt(base)).not.toContain('titre de la vidéo');
  });

  it('adds the video title as context without asking to repeat it', () => {
    const p = buildGenerationPrompt({ ...base, videoTitle: 'J’ai codé sur Mars' });
    expect(p).toContain('J’ai codé sur Mars');
    expect(p).not.toContain('"');
    expect(p).toContain('à ne pas écrire dans l’image');
    expect(p).toContain('plutôt que le répéter');
  });

  it('includes the brand colours when given', () => {
    expect(buildGenerationPrompt(base)).not.toContain('Couleurs de marque');
    const p = buildGenerationPrompt({ ...base, colors: ['#ff0000', '#00ff00'] });
    expect(p).toContain('Couleurs de marque : #ff0000, #00ff00');
  });
});

describe('a generation from a sketch', () => {
  const sketch = { kind: 'sketch' } as const;
  // The people's photos come first, faces before anything else; then the sketch, then the references.
  const roles = [{ kind: 'persona', name: 'Alex' }, sketch, { kind: 'reference' }] as const;

  it('sends the sketch after the people, its composition rule and the rendering, without generated text or title zone', () => {
    for (const lang of ['fr', 'en'] as const) {
      let p = buildGenerationPrompt({ ...base, lang, roles: [...roles], videoTitle: 'Mars', colors: ['#ff0000'], options: { ...DEFAULT_PROMPT_OPTIONS, text: 'style', titleZone: 'top' } });
      const shown = [formatLine(lang, '16:9'), titleLine(lang, 'Mars'), sketchLine(lang, 2), sceneLine(lang, base.brief), identityLine(lang, [...roles]), sketchRenderLine(lang), imagesHeader(lang), ...describeImages(lang, [...roles]), colorsLine(lang, ['#ff0000']), qualityLine(lang), marginLine(lang), priorityLine(lang)];
      for (const block of shown) {
        expect(p).toContain(block);
        p = p.replace(block, '');
      }
      expect(p.trim()).toBe('');
    }
  });

  it('follows the composition, never the drawing, and asks for a realistic photo', () => {
    expect(sketchLine('fr')).toContain('l’image 1 est un croquis');
    expect(sketchLine('fr', 3)).toContain('l’image 3 est un croquis');
    expect(sketchLine('en', 3)).toContain('image 3 is a rough');
    expect(sketchLine('fr')).toContain('N’imite jamais son trait');
    expect(sketchLine('en')).toContain('Never copy its lines');
    expect(sketchRenderLine('fr')).toContain('photo réaliste et percutante de miniature YouTube');
    expect(sketchRenderLine('en')).toContain('realistic, striking YouTube thumbnail photo');
  });

  it('numbers the people first, then the sketch, then the references', () => {
    expect(describeImages('fr', [...roles])).toEqual([expect.stringMatching(/^- Image 1 .*Alex/), expect.stringMatching(/^- Image 2 .*croquis/), expect.stringMatching(/^- Image 3 /)]);
    expect(identityLine('fr', [...roles])).toContain('Alex (image 1)');
  });

  it('from the Gribouillis view with a blank sheet, keeps the scene and the rendering but sends no sketch', () => {
    let p = buildGenerationPrompt({ ...base, sketchView: true, options: { ...DEFAULT_PROMPT_OPTIONS, text: 'style', titleZone: 'top' } });
    for (const block of [formatLine('fr', '16:9'), sceneLine('fr', base.brief), sketchRenderLine('fr'), qualityLine('fr'), marginLine('fr'), priorityLine('fr')]) {
      expect(p).toContain(block);
      p = p.replace(block, '');
    }
    expect(p.trim()).toBe('');
  });

  it('leaves the scene out when it is empty', () => {
    const p = buildGenerationPrompt({ ...base, brief: '  ', roles: [sketch] });
    expect(p).not.toContain('Scène :');
    expect(p).toContain(sketchLine('fr'));
  });
});

describe('describeImages', () => {
  it('groups consecutive photos of the same person', () => {
    const lines = describeImages('fr', [
      { kind: 'persona', name: 'Alex' },
      { kind: 'persona', name: 'Alex' },
      { kind: 'persona', name: 'Sam' },
      { kind: 'reference', label: 'logo' },
    ]);
    expect(lines[0]).toMatch(/^- Images 1–2 : photos d’Alex\./);
    expect(lines[0]).not.toContain('expressions typiques');
    expect(lines[1]).toMatch(/^- Image 3 : photos de Sam\./);
    expect(lines[2]).toMatch(/^- Image 4 : image de référence \(logo\)/);
  });

  it('tells what each reference is for', () => {
    expect(describeImages('fr', [{ kind: 'reference', use: 'style' }])[0]).toContain('référence de style');
    expect(describeImages('fr', [{ kind: 'reference', use: 'object', label: 'montre' }])[0]).toContain('objet (montre) à reproduire');
    expect(describeImages('fr', [{ kind: 'reference' }])[0]).toContain('si le brief n’en parle pas');
  });

  it('supports an index offset', () => {
    expect(describeImages('fr', [{ kind: 'reference' }], 1)[0]).toMatch(/^- Image 2 :/);
  });
});

describe('edit prompts', () => {
  it('applies the instruction fully and keeps only what it does not mention', () => {
    const p = buildEditPrompt('fr', 'Descends le visage');
    expect(p).toContain('À partir de l’image 1 (la miniature actuelle), descends le visage');
    expect(p).toContain('même si elle change la position, la taille ou le cadrage');
    expect(p).toContain('Garde exactement à l’identique tout ce que l’instruction ne mentionne pas');
    expect(p).not.toContain('composition d’origine');
  });

  it('describes extra images starting at index 2', () => {
    expect(buildEditPrompt('fr', 'x', [{ kind: 'persona', name: 'Alex' }])).toContain('- Image 2 : photos d’Alex');
  });

  it('region edits edit the clean image and use the marked copy only as a guide', () => {
    const p = buildRegionEditPrompt('fr', 'ajoute un chapeau');
    expect(p).toContain('Modifie l’image 1');
    expect(p).toContain('L’image 2 est la même miniature avec un calque magenta translucide');
    expect(p).toContain('à l’intérieur de la zone marquée sur l’image 2 : ajoute un chapeau');
  });

  it('region edits describe the selected people after the two images of the thumbnail', () => {
    const p = buildRegionEditPrompt('fr', 'remplace ce visage', [{ kind: 'persona', name: 'Alex' }, { kind: 'persona', name: 'Alex' }, { kind: 'persona', name: 'Sam' }]);
    expect(p).toContain('Autres images jointes :');
    expect(p).toContain('- Images 3–4 : photos d’Alex');
    expect(p).toContain('- Image 5 : photos de Sam');
    expect(buildRegionEditPrompt('fr', 'x')).not.toContain('Autres images jointes');
  });
});

describe('buildUpscalePrompt', () => {
  it('asks for the same image, only sharper', () => {
    const p = buildUpscalePrompt('fr');
    expect(p).toMatch(/^Agrandis l’image 1/);
    expect(p).toContain('Reproduis-la exactement');
    expect(p).toContain('N’ajoute, ne supprime, ne déplace et ne restyle rien');
  });
});

describe('buildOutpaintPrompt', () => {
  it('fills only the grey areas, without new subjects', () => {
    const p = buildOutpaintPrompt('fr');
    expect(p).toContain('zones gris moyen, plates et uniformes, sont vides');
    expect(p).toContain('Ne change rien en dehors des zones grises');
    expect(p).toContain('ne laisse aucun gris');
  });
});

describe('the prompts follow the interface language', () => {
  const en = { ...base, lang: 'en' as const, brief: 'A developer on Mars' };

  it('writes the whole generation prompt in that language', () => {
    const roles = [{ kind: 'persona', name: 'Alex' }, { kind: 'reference', use: 'style', label: 'logo' }] as const;
    const options = { text: 'style', titleZone: 'bottom-right', brandWeight: 'dominant' } as const;
    const p = buildGenerationPrompt({ ...en, roles: [...roles], videoTitle: 'Mars', colors: ['#ff0000'], options });
    expect(p).toMatch(/^Generate a YouTube video thumbnail in 16:9 format\. The thumbnail will appear next to the video title: Mars\./);
    for (const part of ['Scene: A developer on Mars', 'Attached images, in order:', '- Image 1: photos of Alex.', '- Image 2: style reference (logo):', 'Brand colours: #ff0000.', 'the corner where the duration appears']) {
      expect(p).toContain(part);
    }
    // None of the French words the prompts are made of.
    expect(p).not.toMatch(/\b(Génère|Scène|Direction artistique|miniature|Couleurs|Garde|Images jointes)\b/);
  });

  it('keeps the blocks shown in the brief panel the same as what is sent', () => {
    let p = buildGenerationPrompt({ ...en, videoTitle: 'Mars' });
    for (const block of [formatLine('en', '16:9'), titleLine('en', 'Mars'), sceneLine('en', en.brief), textLine('en'), qualityLine('en'), marginLine('en'), priorityLine('en')]) {
      expect(p).toContain(block);
      p = p.replace(block, '');
    }
    expect(p.trim()).toBe('');
  });

  it('writes the edit prompts in that language', () => {
    const edit = buildEditPrompt('en', 'Make the face bigger', [{ kind: 'persona', name: 'Alex' }]);
    expect(edit).toContain('Starting from image 1 (the current thumbnail), make the face bigger');
    expect(edit).toContain('Other attached images:\n- Image 2: photos of Alex');
    expect(buildRegionEditPrompt('en', 'add a hat')).toContain('inside the area marked on image 2: add a hat');
    expect(buildHealPrompt('en')).toContain('Add nothing new');
    expect(buildHealPrompt('fr')).toContain('N’ajoute rien de nouveau');
    expect(buildUpscalePrompt('en')).toMatch(/^Enlarge image 1/);
    expect(buildOutpaintPrompt('en')).toContain('Change nothing outside the grey areas');
  });

  it('previews the missing title in that language', () => {
    expect(titlePreviewLine('en', ' ')).toContain('[video title]');
  });
});

describe('buildRemovePrompt', () => {
  it('asks to take away what is painted and rebuild the background, adding nothing', () => {
    const fr = buildRemovePrompt('fr');
    expect(fr).toContain('à l’intérieur de la zone marquée sur l’image 2 : retire tout ce qui s’y trouve, ombres et reflets compris');
    expect(fr).toContain('reconstruis le fond');
    expect(fr).toContain('N’ajoute aucun nouvel objet, personnage ni texte');
    const en = buildRemovePrompt('en');
    expect(en).toContain('inside the area marked on image 2: remove everything in it, shadows and reflections included');
    expect(en).toContain('rebuild the background');
    expect(en).toContain('Add no new object, character or text');
  });
});
