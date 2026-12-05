import {
  Button,
  Dropdown,
  Popover,
  SegmentedControl,
  Separator,
  Tooltip,
  defaultTheme,
  glowTheme,
  monoTheme,
  raftTheme,
  type DropdownOption,
  type PikaTheme,
  type SegmentedControlOption,
  type ThemeMode,
  type ThemeName,
} from '@pika-lab/react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Monitor, Moon, Palette, Sun } from './icons';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface ThemePresetOption {
  readonly value: ThemeName;
  readonly theme: PikaTheme;
  readonly label: string;
  readonly desc: string;
  readonly swatchLight: string;
  readonly swatchDark: string;
}

export const THEME_PRESET_OPTIONS = [
  {
    value: defaultTheme.name,
    theme: defaultTheme,
    label: '默认',
    desc: '经典翡玉，清爽通用',
    swatchLight: '#18a058',
    swatchDark: '#63e2b7',
  },
  {
    value: monoTheme.name,
    theme: monoTheme,
    label: '素墨',
    desc: '纯粹黑白灰，极简克制',
    swatchLight: '#171717',
    swatchDark: '#ededed',
  },
  {
    value: glowTheme.name,
    theme: glowTheme,
    label: '流萤',
    desc: '晨雾青柠，柔光氛围',
    swatchLight: '#c7f235',
    swatchDark: '#d2ff47',
  },
  {
    value: raftTheme.name,
    theme: raftTheme,
    label: 'Raft',
    desc: 'Raft 黄，墨线贴纸',
    swatchLight: '#ffd440',
    swatchDark: '#ffd440',
  },
] as const satisfies readonly ThemePresetOption[];

export const DEFAULT_THEME_PRESET: ThemeName = 'default';

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ThemeMode;
  preset: ThemeName;
  hydrated: boolean;
  cycle: () => void;
  setPreference: (next: ThemePreference) => void;
  setPreset: (next: ThemeName) => void;
}

const STORAGE_KEY = 'artea-theme';
const PRESET_STORAGE_KEY = 'artea-theme-preset';

const serializedPresetValues = JSON.stringify(THEME_PRESET_OPTIONS.map(option => option.value));

/**
 * Runs synchronously in `<head>` before first paint so Pika tokens
 * (`data-p-theme-mode` and `data-p-theme`) and native form/scrollbar colors
 * match the stored preferences without flashing.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var s=localStorage.getItem('${STORAGE_KEY}');var pref=s==='light'||s==='dark'?s:'system';var mode=pref==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):pref;var presets=${serializedPresetValues};var p=localStorage.getItem('${PRESET_STORAGE_KEY}');var preset=presets.indexOf(p)!==-1?p:'${DEFAULT_THEME_PRESET}';var root=document.documentElement;root.dataset.pThemeMode=mode;root.dataset.blogThemePref=pref;if(preset==='${DEFAULT_THEME_PRESET}'){delete root.dataset.pTheme}else{root.dataset.pTheme=preset}root.classList.toggle('dark',mode==='dark');root.style.colorScheme=mode}catch(e){}})();`;

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'system',
  resolved: 'light',
  preset: DEFAULT_THEME_PRESET,
  hydrated: false,
  cycle: () => undefined,
  setPreference: () => undefined,
  setPreset: () => undefined,
});

export function isThemePreset(value: string | null): value is ThemeName {
  return THEME_PRESET_OPTIONS.some(option => option.value === value);
}

export function getThemePresetOption(value: ThemeName): ThemePresetOption {
  return THEME_PRESET_OPTIONS.find(option => option.value === value) ?? THEME_PRESET_OPTIONS[0];
}

function getSystemTheme(): ThemeMode {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredPreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function readStoredPreset(): ThemeName {
  try {
    const value = window.localStorage.getItem(PRESET_STORAGE_KEY);
    return isThemePreset(value) ? value : DEFAULT_THEME_PRESET;
  } catch {
    return DEFAULT_THEME_PRESET;
  }
}

function applyDocumentTheme(preference: ThemePreference, mode: ThemeMode, preset: ThemeName) {
  const root = document.documentElement;
  root.dataset.pThemeMode = mode;
  root.dataset.blogThemePref = preference;
  if (preset === DEFAULT_THEME_PRESET) {
    delete root.dataset.pTheme;
  } else {
    root.dataset.pTheme = preset;
  }
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
  document.dispatchEvent(new CustomEvent('artea-theme-change', { detail: { theme: mode, preference, preset } }));
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [resolved, setResolved] = useState<ThemeMode>('light');
  const [preset, setPresetState] = useState<ThemeName>(DEFAULT_THEME_PRESET);
  const [hydrated, setHydrated] = useState(false);

  const preferenceRef = useRef<ThemePreference>(preference);
  const resolvedRef = useRef<ThemeMode>(resolved);
  const presetRef = useRef<ThemeName>(preset);

  useEffect(() => {
    const sync = () => {
      const nextPreference = readStoredPreference();
      const nextResolved = nextPreference === 'system' ? getSystemTheme() : nextPreference;
      const nextPreset = readStoredPreset();
      preferenceRef.current = nextPreference;
      resolvedRef.current = nextResolved;
      presetRef.current = nextPreset;
      setPreferenceState(nextPreference);
      setResolved(nextResolved);
      setPresetState(nextPreset);
      setHydrated(true);
      applyDocumentTheme(nextPreference, nextResolved, nextPreset);
    };
    sync();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY || event.key === PRESET_STORAGE_KEY) {
        sync();
      }
    };
    media.addEventListener('change', sync);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setPreference = useCallback((nextPreference: ThemePreference) => {
    try {
      if (nextPreference === 'system') window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, nextPreference);
    } catch {
      // Theme still applies for the active session when storage is unavailable.
    }
    const nextResolved = nextPreference === 'system' ? getSystemTheme() : nextPreference;
    preferenceRef.current = nextPreference;
    resolvedRef.current = nextResolved;
    setPreferenceState(nextPreference);
    setResolved(nextResolved);
    applyDocumentTheme(nextPreference, nextResolved, presetRef.current);
  }, []);

  const cycle = useCallback(() => {
    const current = preferenceRef.current;
    const nextPreference: ThemePreference = current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light';
    setPreference(nextPreference);
  }, [setPreference]);

  const setPreset = useCallback((nextPreset: ThemeName) => {
    try {
      window.localStorage.setItem(PRESET_STORAGE_KEY, nextPreset);
    } catch {
      // Preset still applies for the active session when storage is unavailable.
    }
    presetRef.current = nextPreset;
    setPresetState(nextPreset);
    applyDocumentTheme(preferenceRef.current, resolvedRef.current, nextPreset);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, resolved, preset, hydrated, cycle, setPreference, setPreset }),
    [preference, resolved, preset, hydrated, cycle, setPreference, setPreset],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

const themeLabels: Record<ThemePreference, string> = {
  light: '浅色模式',
  dark: '深色模式',
  system: '跟随系统',
};

const modeOptions: SegmentedControlOption<ThemePreference>[] = [
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
  { label: '跟随', value: 'system' },
];

function ThemeIcon({ preference }: { preference: ThemePreference }) {
  switch (preference) {
    case 'light':
      return <Sun aria-hidden='true' size={16} strokeWidth={1.75} />;
    case 'dark':
      return <Moon aria-hidden='true' size={16} strokeWidth={1.75} />;
    case 'system':
      return <Monitor aria-hidden='true' size={16} strokeWidth={1.75} />;
  }
}

function ThemePresetLabel({
  current,
  description,
  label,
  swatch,
}: {
  current: boolean;
  description: string;
  label: string;
  swatch: string;
}) {
  return (
    <span className='blog-theme-option'>
      <span className='blog-theme-option__lead'>
        <span aria-hidden='true' className='blog-theme-option__swatch' style={{ background: swatch }} />
        <span className='blog-theme-option__meta'>
          <span className='blog-theme-option__name'>{label}</span>
          <span className='blog-theme-option__desc'>{description}</span>
        </span>
      </span>
      {current ? (
        <span className='blog-theme-option__check' aria-hidden='true'>
          <Check size={14} strokeWidth={2.2} />
        </span>
      ) : null}
    </span>
  );
}

export function ThemeToggle({ variant = 'header' }: { variant?: 'header' | 'pill' }) {
  const { preference, resolved, preset, cycle, setPreference, setPreset } = useTheme();
  const modeLabel = themeLabels[preference];
  const currentPreset = getThemePresetOption(preset);
  const currentSwatch = resolved === 'dark' ? currentPreset.swatchDark : currentPreset.swatchLight;

  const presetOptions = useMemo<DropdownOption<ThemeName>[]>(
    () =>
      THEME_PRESET_OPTIONS.map(option => ({
        key: option.value,
        label: (
          <ThemePresetLabel
            current={option.value === preset}
            description={option.desc}
            label={option.label}
            swatch={resolved === 'dark' ? option.swatchDark : option.swatchLight}
          />
        ),
      })),
    [preset, resolved],
  );

  if (variant === 'pill') {
    return (
      <Popover
        trigger='click'
        placement='bottom-end'
        showArrow={false}
        content={
          <div className='trip-theme-popover'>
            <div className='trip-theme-popover__section'>
              <span className='trip-theme-popover__label'>外观模式</span>
              <SegmentedControl
                size='small'
                block
                value={preference}
                options={modeOptions}
                onUpdateValue={setPreference}
              />
            </div>
            <Separator />
            <div className='trip-theme-popover__section'>
              <span className='trip-theme-popover__label'>主题风格</span>
              <div className='trip-theme-popover__presets' role='group' aria-label='选择主题风格'>
                {THEME_PRESET_OPTIONS.map(option => {
                  const active = option.value === preset;
                  return (
                    <button
                      key={option.value}
                      type='button'
                      className={`trip-theme-popover__preset-btn${active ? ' trip-theme-popover__preset-btn--active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setPreset(option.value)}
                    >
                      <ThemePresetLabel
                        current={active}
                        description={option.desc}
                        label={option.label}
                        swatch={resolved === 'dark' ? option.swatchDark : option.swatchLight}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        }
      >
        <button
          type='button'
          className='trip-icon-pill trip-theme-pill'
          aria-label={`外观与主题设置，当前${currentPreset.label} · ${modeLabel}`}
          title={`外观：${currentPreset.label} · ${modeLabel}`}
        >
          <Palette aria-hidden='true' size={16} strokeWidth={1.75} />
          <span aria-hidden='true' className='trip-theme-pill__dot' style={{ background: currentSwatch }} />
        </button>
      </Popover>
    );
  }

  return (
    <>
      <Dropdown options={presetOptions} placement='bottom-end' trigger='click' onSelect={setPreset}>
        <Button
          attrType='button'
          quaternary
          size='small'
          className='blog-nav__theme-button'
          aria-label={`切换主题风格，当前${currentPreset.label}`}
          title={`主题风格：${currentPreset.label}`}
          icon={<Palette aria-hidden='true' size={15} strokeWidth={1.75} />}
        >
          <span className='blog-theme-trigger__label'>{currentPreset.label}</span>
        </Button>
      </Dropdown>
      <Tooltip content={`深浅模式：${modeLabel}（点击切换）`}>
        <Button
          attrType='button'
          quaternary
          size='small'
          className='blog-nav__icon-button'
          aria-label={`切换深浅模式，当前${modeLabel}`}
          onClick={cycle}
          icon={<ThemeIcon preference={preference} />}
        />
      </Tooltip>
    </>
  );
}
