import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

import { fmtSegments } from '../data/chats';

/// Message ka text: normal baat aam, `*narration*` italic.
export function RichText({
  text,
  style,
  emStyle,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  emStyle?: StyleProp<TextStyle>;
}) {
  const segs = fmtSegments(text);
  return (
    <Text style={style}>
      {segs.map((s, i) =>
        s.em ? (
          <Text key={i} style={[{ fontStyle: 'italic' }, emStyle]}>
            {s.text}
          </Text>
        ) : (
          <Text key={i}>{s.text}</Text>
        ),
      )}
    </Text>
  );
}
