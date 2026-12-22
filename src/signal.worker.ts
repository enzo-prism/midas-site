import { createField, type Field, type Layout } from './signal-field';

export type SignalMessage = { canvas: OffscreenCanvas } | { layout: Layout } | { play: boolean };

let field: Field | undefined;
self.onmessage = ({ data }: MessageEvent<SignalMessage>) => {
  if ('canvas' in data) field = createField(data.canvas, new OffscreenCanvas(1, 1));
  else if ('layout' in data) field?.layout(data.layout);
  else field?.play(data.play);
};
