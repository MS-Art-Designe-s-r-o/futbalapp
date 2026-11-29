import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Obal obrazovky s poľom na písanie, ktorý klávesnica neprekryje.
 *  - Android: zmeria, o koľko klávesnica zasahuje do obrazovky (skutočná poloha na displeji), a o toľko zdvihne obsah.
 *    Funguje aj pri edge-to-edge (Android 15+), kde okno pri klávesnici nemení veľkosť, aj pri starom správaní (prekryv 0).
 *  - iOS: KeyboardAvoidingView s posunom o hlavičku.
 */
export function KeyboardAvoid({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  const ref = useRef<View>(null);
  const [pad, setPad] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'ios') return;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const measure = (screenY: number) =>
      ref.current?.measureInWindow((_x, y, _w, h) => {
        setPad(Math.round(Math.max(0, y + h - screenY)));
      });
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      const screenY = e.endCoordinates.screenY;
      // okno sa môže po zobrazení klávesnice ešte zmenšiť (adjustResize) alebo klávesnica zmeniť výšku — premeraj viackrát
      measure(screenY);
      timers.forEach(clearTimeout);
      timers = [150, 400, 800].map((ms) => setTimeout(() => measure(Keyboard.metrics()?.screenY ?? screenY), ms));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      timers.forEach(clearTimeout);
      setPad(0);
    });
    return () => {
      timers.forEach(clearTimeout);
      show.remove();
      hide.remove();
    };
  }, []);

  if (Platform.OS === 'ios') {
    return (
      <KeyboardAvoidingView style={style} behavior="padding" keyboardVerticalOffset={insets.top + 44}>
        {children}
      </KeyboardAvoidingView>
    );
  }
  return (
    <View ref={ref} collapsable={false} style={[style, { paddingBottom: pad }]}>
      {children}
    </View>
  );
}
