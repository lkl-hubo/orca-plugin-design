import {
  Button,
  Callout,
  Row,
  Spinner,
  Stack,
  Text,
  atom,
  plugin,
  read,
  set,
  type PanelContext,
} from 'orca';

const openingAtom = atom(false);
const settledAtom = atom(false);
const errorAtom = atom<string | null>(null);
let visibleAtomRef: PanelContext['visible'] | null = null;
let lastVisible = false;

async function openGallery(): Promise<void> {
  if (read(openingAtom)) return;
  set(openingAtom, true);
  set(settledAtom, false);
  set(errorAtom, null);
  try {
    const res = (await plugin.request('studio.gallery.open')) as
      | { ok?: boolean; error?: string }
      | null
      | undefined;
    if (!res?.ok) {
      set(errorAtom, String(res?.error || '打开设计中心失败，请稍后重试'));
    }
  } catch (err) {
    set(errorAtom, String((err as Error)?.message || err || '打开设计中心失败'));
  } finally {
    set(openingAtom, false);
    set(settledAtom, true);
  }
}

export function setup(ctx: PanelContext): void {
  visibleAtomRef = ctx.visible;
  lastVisible = false;
  ctx.subscriptions.push(
    plugin.on('studio.opening', (payload: unknown) => {
      const data = payload as { opening?: boolean } | null | undefined;
      set(openingAtom, Boolean(data?.opening));
    }),
  );
}

export default function StudioPanel() {
  const isVisible = visibleAtomRef ? read(visibleAtomRef) : true;
  if (isVisible && !lastVisible) {
    lastVisible = true;
    queueMicrotask(() => {
      set(settledAtom, false);
      void openGallery();
    });
  } else if (!isVisible && lastVisible) {
    lastVisible = false;
  }

  const opening = read(openingAtom);
  const settled = read(settledAtom);
  const error = read(errorAtom);

  if (error) {
    return (
      <Stack gap="md">
        <Callout tone="danger" title="无法打开设计中心" icon="error">
          <Stack gap="sm">
            <Text size="sm">{error}</Text>
            <Row gap="sm" align="center">
              <Button
                variant="solid"
                tone="accent"
                disabled={opening}
                onPress={() => {
                  void openGallery();
                }}
              >
                重试
              </Button>
            </Row>
          </Stack>
        </Callout>
      </Stack>
    );
  }

  if (!opening && settled) {
    return (
      <Stack gap="sm">
        <Text size="sm" tone="muted">
          已在当前工作区打开设计中心标签页；若未自动切换，请在左侧选择工作区或点击下方重新打开。
        </Text>
        <Row gap="sm" align="center">
          <Button
            variant="solid"
            tone="accent"
            onPress={() => {
              void openGallery();
            }}
          >
            打开设计中心
          </Button>
        </Row>
      </Stack>
    );
  }

  return (
    <Row gap="sm" align="center">
      <Spinner label="正在打开设计中心" labelHidden />
      <Text size="sm" tone="muted">
        正在打开设计中心…
      </Text>
    </Row>
  );
}
