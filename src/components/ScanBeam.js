import { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { colors } from '../theme';
import { useVibe } from '../SkinVibeContext';

export default function ScanBeam({ step, steps }) {
  const { vibeColor, vibeGlow } = useVibe();
  const beamY = useRef(new Animated.Value(0)).current;
  const stepFade = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beamY, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(beamY, { toValue: 0, duration: 2000, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  useEffect(() => {
    stepFade.setValue(0);
    Animated.timing(stepFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();

    const progress = ((step + 1) / steps.length) * 100;
    Animated.timing(progressWidth, { toValue: progress, duration: 600, useNativeDriver: false }).start();
  }, [step]);

  const frameHeight = 180;
  const beamTranslateY = beamY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, frameHeight - 4],
  });

  return (
    <View style={s.container}>
      <View style={[s.frame, { borderColor: vibeColor + '40' }]}>
        <Animated.View
          style={[
            s.beam,
            {
              backgroundColor: vibeColor,
              shadowColor: vibeColor,
              transform: [{ translateY: beamTranslateY }],
            },
          ]}
        />
        <View style={s.gridOverlay}>
          {[0, 1, 2].map(i => (
            <View key={`h${i}`} style={[s.gridLineH, { top: `${25 * (i + 1)}%`, backgroundColor: vibeColor + '10' }]} />
          ))}
          {[0, 1, 2].map(i => (
            <View key={`v${i}`} style={[s.gridLineV, { left: `${25 * (i + 1)}%`, backgroundColor: vibeColor + '10' }]} />
          ))}
        </View>
        <View style={[s.cornerTL, { borderColor: vibeColor }]} />
        <View style={[s.cornerTR, { borderColor: vibeColor }]} />
        <View style={[s.cornerBL, { borderColor: vibeColor }]} />
        <View style={[s.cornerBR, { borderColor: vibeColor }]} />
      </View>

      <Animated.Text style={[s.stepText, { opacity: stepFade }]}>
        {steps[step]}
      </Animated.Text>

      <View style={s.progressTrack}>
        <Animated.View
          style={[
            s.progressFill,
            {
              backgroundColor: vibeColor,
              width: progressWidth.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>

      <Text style={s.phaseLabel}>
        Phase {step + 1} of {steps.length}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  frame: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden',
    marginBottom: 32,
  },
  beam: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 1,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 6,
  },
  gridOverlay: { ...StyleSheet.absoluteFillObject },
  gridLineH: { position: 'absolute', left: 0, right: 0, height: 1 },
  gridLineV: { position: 'absolute', top: 0, bottom: 0, width: 1 },
  cornerTL: { position: 'absolute', top: -1, left: -1, width: 16, height: 16, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 8 },
  cornerTR: { position: 'absolute', top: -1, right: -1, width: 16, height: 16, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: 8 },
  cornerBL: { position: 'absolute', bottom: -1, left: -1, width: 16, height: 16, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: 8 },
  cornerBR: { position: 'absolute', bottom: -1, right: -1, width: 16, height: 16, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: 8 },
  stepText: { fontSize: 15, color: colors.text, fontWeight: '600', textAlign: 'center', marginBottom: 20 },
  progressTrack: { width: '100%', height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: 'hidden', marginBottom: 12 },
  progressFill: { height: '100%', borderRadius: 2 },
  phaseLabel: { fontSize: 12, color: colors.textDim, fontWeight: '500' },
});
