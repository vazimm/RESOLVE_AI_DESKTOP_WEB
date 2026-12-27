import { preparePhoto } from '@/utils/image';

const file = new File(['foto'], 'foto.png', { type: 'image/png' });
const context = { fillRect: jest.fn(), drawImage: jest.fn(), fillStyle: '' };

function mockImage(event: 'load' | 'error', width = 0, height = 0) {
  URL.createObjectURL = jest.fn(() => 'blob:foto');
  URL.revokeObjectURL = jest.fn();
  jest
    .spyOn(HTMLImageElement.prototype, 'src', 'set')
    .mockImplementation(function (this: HTMLImageElement) {
      Object.defineProperties(this, {
        naturalWidth: { value: width },
        naturalHeight: { value: height },
      });
      setTimeout(() => this.dispatchEvent(new Event(event)));
    });
}

beforeEach(() => {
  jest
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as unknown as null);
  jest
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockImplementation((type) => `data:${type};base64,foto`);
});

afterEach(() => jest.restoreAllMocks());

it.each([
  [4000, 3000, 1600, 1200],
  [3000, 4000, 1200, 1600],
  [800, 600, 800, 600],
])(
  'converte uma foto de %sx%s para JPEG de %sx%s',
  async (width, height, newWidth, newHeight) => {
    mockImage('load', width, height);
    await expect(preparePhoto(file)).resolves.toBe(
      'data:image/jpeg;base64,foto'
    );
    expect(context.drawImage).toHaveBeenLastCalledWith(
      expect.any(HTMLImageElement),
      0,
      0,
      newWidth,
      newHeight
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
  }
);

it('recusa um arquivo que o navegador não consegue abrir', async () => {
  mockImage('error');
  await expect(preparePhoto(file)).rejects.toThrow('corrompida');
});
