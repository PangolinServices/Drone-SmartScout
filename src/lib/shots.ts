export interface Shot {
  stop: number;
  title: string;
  cue: string;
  fallback: string;
  allowance: string;
  start: number;
  end: number;
  take: number;
  sampleStart?: number;
  sampleEnd?: number;
  mode?: 'Dronie' | 'Circle';
}

interface Options {
  long: boolean;
  dry: boolean;
  quiet: boolean;
  ground: boolean;
  assisted: boolean;
  circle: boolean;
  dronie: boolean;
}

type Direction = Pick<Shot, 'title' | 'cue' | 'fallback' | 'allowance' | 'mode'> & {
  stop?: number;
};

function directions(id: string, o: Options): Direction[] {
  switch (id) {
    case 'P': {
      const shared = { allowance: '20 min from one spot on the paving', fallback: 'Stay on safe paving. Use a second stone texture instead of a view; postpone if conditions are unsafe.' };
      return [
        { ...shared, title: 'Stone joint', cue: 'At the paved end, hold on a joint between stones. Frame a single diagonal with no beach or horizon in view.' },
        { ...shared, title: 'Across the pattern', cue: 'Without leaving the paving, widen from the joint to the pattern across the path. Settle on a matching diagonal.' },
        { ...shared, title: 'A quieter line', cue: 'From that same position, look for a pine branch against sky. Match the diagonal and hold. If there is no suitable branch, stay with the rhythm of the paving.' },
      ];
    }
    case 'K':
      return [
        { title: 'Pine detail', allowance: '10 min for shots 1–2', cue: 'At the end of the paved footway, frame a low pine bough if one is visible. Hold a needle or cone against a plain background. Leave all plants in place.', fallback: 'If you cannot see a pine, frame the lines of the paving instead.' },
        { title: 'A change underfoot', allowance: '10 min for shots 1–2', cue: 'From the same position, widen toward the change from paving to sand. Let the line carry the eye into the frame.', fallback: 'If wind or rain makes the wider take impractical, make two steady close shots from accessible ground.' },
        { title: 'A quiet horizon', stop: 2, allowance: '12 min', cue: 'At the end of the mapped sand section, hold a broad view of water only if visible. Keep the horizon still; do not extend the route in search of a second coast.', fallback: 'If there is no water view, hold on a ripple in the sand. If the sand section is closed or unsafe, do not enter; drop the stop and replan.' },
      ];
    case 'A':
      return [
        {
          title: 'Detail',
          allowance: '12 min for shots 1–2',
          cue: 'Face the shopfront. Hold the latch just left of centre, side light on the slats. Cut on the glint to the same edge.',
          fallback: 'In flat light, hold on the wood grain.',
        },
        {
          title: 'Reveal',
          allowance: '12 min for shots 1–2',
          cue: 'From that vertical edge, ease wider toward the brighter street. Keep the shutter left while the shops appear at right. Settle for a second and cut along the roofline.',
          fallback: 'Cut between two steady framings.',
        },
        {
          title: 'Closing view',
          stop: 2,
          allowance: '13 min',
          cue: 'Face the bright end of the street. Match the roofline, leave the bottom third for paving, then hold still and fade.',
          fallback: 'If the view gets busy, crop to the upper windows.',
        },
      ];
    case 'B': {
      const shared = {
        allowance: '30 min at the arch',
        fallback:
          'Use the outline against the sky in flat light. Skip this stop if access is uncertain.',
      };
      const shots = [
        {
          ...shared,
          title: 'The rim',
          cue: 'Face the square from the shade. Fill the frame with the dark curve and leave a sliver of sky at right. Hold and cut on the bright rim.',
        },
        {
          ...shared,
          title: 'Twin spires',
          cue: o.quiet
            ? 'Crop above the paving. Hold the two towers still against the light and cut on the nearer spire.'
            : 'From the dark edge, pan gently across the opening. Frame both towers against the light and cut as the nearer spire centres.',
        },
        {
          ...shared,
          title: 'The square',
          cue:
            (o.quiet
              ? 'Stay above the paving and hold both towers still.'
              : 'Widen to include paving and both sides of the arch. Hold the skyline.') +
            (o.long ? ' Cut straight to the curve.' : ' Fade on the hold.'),
        },
      ];
      if (o.long)
        shots.push({
          ...shared,
          title: 'Return to the curve',
          cue: 'Face the opening again. Isolate the lit curve against the dark stone and hold the final frame steady to the end.',
        });
      return shots;
    }
    case 'C': {
      const shared = {
        allowance: '32 min at the reflection',
        fallback: o.dry
          ? 'If glass also fails, omit the reflection sequence.'
          : 'Use a window in dry weather. If neither surface works, omit this sequence.',
      };
      return [
        {
          ...shared,
          title: o.dry ? 'Window reflection' : 'Inverted tower',
          cue: o.dry
            ? 'Face the glass. Fill the pane with the reflected tower in side light. Hold and cut at its edge.'
            : 'Look down at wet paving. Centre the inverted tower and crop out the stones. Cut when the reflection settles.',
        },
        {
          ...shared,
          title: 'Find the ridge',
          cue: o.dry
            ? 'Reframe along the window edge from the reflected spire to the trim. Match-cut to the roofs.'
            : 'Tilt slowly up past the stone edge until the real roofs appear. Cut on the ridge.',
        },
        {
          ...shared,
          title: 'Upright skyline',
          cue: 'Face the roofs. Match the upright roofline with sky above, letting side light pick out the edge. Hold still and fade.',
        },
      ];
    }
    case 'D': {
      const shared = {
        allowance: '27 min at the square',
        fallback:
          'Repeat the peak if the dial is unclear. Omit the sequence if the view is blocked.',
      };
      return [
        {
          ...shared,
          title: 'The dial',
          cue: 'Face the tower across the square. Frame the dial tightly with one hand on a diagonal. Hold and cut on that line.',
        },
        {
          ...shared,
          title: 'The peak',
          cue: 'From the dial, widen to reveal the peak against pale sky and the roof edges. Settle with the tower on the left third and cut.',
        },
        {
          ...shared,
          title: 'Open square',
          cue: 'Keep the tower on the left. Look across the square, leaving open space to the right. Hold to the end.',
        },
      ];
    }
    case 'S': {
      const assisted = o.assisted && !o.ground;
      return [
        {
          title: 'Texture',
          allowance: '5 min including setup',
          cue: 'On the ground, frame the unoccupied red sail in even light. Hold its seam across the lower third. Match the diagonal into the next frame.',
          fallback: 'Stay on the ground for the entire edit if aerial checks are incomplete.',
        },
        {
          title: 'Reveal',
          allowance: o.ground
            ? '12 min for shots 2–3'
            : assisted && !o.dronie
              ? '3 min ground filming'
              : '3 min including return',
          mode: assisted && o.dronie ? 'Dronie' : undefined,
          cue:
            o.ground || (assisted && !o.dronie)
              ? 'From the ground, match the seam from a tight detail to the whole triangle. Take ten seconds of each and cut on the centre.'
              : 'Frame the diagonal edge from above. Let the red detail resolve into a triangle against the grass. Cut while the sail still fills the centre.',
          fallback:
            'From an accessible ground angle, take a tight detail and a steady wide for 10 seconds each. Match the seam across the cut.',
        },
        {
          title: 'Changing backdrop',
          allowance: o.ground
            ? '12 min for shots 2–3'
            : assisted && !o.circle
              ? '3 min ground filming'
              : '3 min including return',
          mode: assisted && o.circle ? 'Circle' : undefined,
          cue:
            o.ground || (assisted && !o.circle)
              ? 'From a second clear ground angle, keep the sail the same size. Cut to the new background and hold still.'
              : 'Keep the red triangle centred as the background shifts behind it. End on the broadest clean view and hold.',
          fallback:
            'From a second clear ground angle, match the sail size. Record nine steady seconds and cut to the shifted background.',
        },
      ];
    }
    default:
      throw new Error('Unknown shot sheet');
  }
}

// Full edit and sample share a shot identity but have independent clocks.
export function makeShots(id: string, opts: Options): Shot[] {
  const edges = [0, 4, 10, 15];
  const edit = opts.long && id === 'B' ? [0, 6, 14, 21, 30] : edges;
  return directions(id, opts).map((direction, i) => ({
    stop: 1,
    ...direction,
    start: edit[i],
    end: edit[i + 1],
    take: [8, 10, 9, 12][i],
    ...(i < 3 && { sampleStart: edges[i], sampleEnd: edges[i + 1] }),
  }));
}
