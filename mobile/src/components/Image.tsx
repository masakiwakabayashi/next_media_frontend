import { Image as ExpoImage } from 'expo-image';
import type { ComponentProps } from 'react';
import { useCssElement } from 'react-native-css';

// expo-image は className を直接受け取れないため、NativeWind 用に包む
export function Image(props: ComponentProps<typeof ExpoImage> & { className?: string }) {
  return useCssElement(ExpoImage, props, { className: 'style' });
}
