import React, { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { LazyImage } from './LazyImage';

interface ImageCarouselProps {
  urls: string[];
  /** False while the hosting card is off-screen (delays the first load). */
  visible?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}

/** A mouse can't swipe, so browsers with one get arrow buttons. */
const hasMouse =
  Platform.OS === 'web' &&
  !!(globalThis as any).matchMedia?.('(any-pointer: fine)').matches;

/** Swipeable pictures. Fills its parent, which must have a height. */
export const ImageCarousel = ({
  urls,
  visible = true,
  onPress,
  onLongPress,
}: ImageCarouselProps) => {
  const scrollRef = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  const goTo = (next: number) =>
    scrollRef.current?.scrollTo({ x: next * width, animated: true });

  const arrow = (direction: -1 | 1) => {
    const next = index + direction;
    if (!hasMouse || next < 0 || next >= urls.length) return null;
    return (
      <TouchableOpacity
        onPress={() => goTo(next)}
        style={[styles.arrow, direction < 0 ? styles.arrowLeft : styles.arrowRight]}
        accessibilityRole="button"
        accessibilityLabel={direction < 0 ? 'Previous picture' : 'Next picture'}
      >
        <MaterialIcons
          name={direction < 0 ? 'chevron-left' : 'chevron-right'}
          size={28}
          color="#fff"
        />
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={styles.fill}
      onLayout={e => {
        const next = e.nativeEvent.layout.width;
        if (next === width) return;
        setWidth(next);
        // Keep the same picture in view when the window is resized.
        if (index > 0) {
          requestAnimationFrame(() =>
            scrollRef.current?.scrollTo({ x: index * next, animated: false }),
          );
        }
      }}
    >
      {width > 0 && (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={e => {
            const page = Math.round(e.nativeEvent.contentOffset.x / width);
            setIndex(Math.min(Math.max(page, 0), urls.length - 1));
          }}
        >
          {urls.map((uri, i) => (
            <Pressable
              key={`${uri}-${i}`}
              onPress={onPress}
              onLongPress={onLongPress}
              delayLongPress={350}
              style={[styles.slide, { width }]}
              accessibilityLabel={`Picture ${i + 1} of ${urls.length}`}
            >
              <LazyImage
                uri={uri}
                style={styles.fill}
                // Only the current picture and its neighbours are fetched.
                visible={visible && Math.abs(i - index) <= 1}
              />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {arrow(-1)}
      {arrow(1)}
      <View style={styles.counter} pointerEvents="none">
        <Text style={styles.counterText}>
          {index + 1}/{urls.length}
        </Text>
      </View>
      <View style={styles.dots} pointerEvents="none">
        {urls.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  slide: { height: '100%' },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  arrowLeft: { left: 10 },
  arrowRight: { right: 10 },
  counter: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  counterText: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  dots: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { backgroundColor: '#fff' },
});
