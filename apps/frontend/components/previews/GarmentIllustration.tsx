import { useId } from "react";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// Outline, main folds or seams, and optional contrasting border in a 360 × 270 frame.
const saree =
  "M163 35 Q180 67 197 35 L217 42 244 84 223 96 211 78 214 116 230 223 Q182 239 129 224 L146 117 149 78 137 96 116 84 143 42Z";
const coat =
  "M163 40 L165 29 Q180 35 195 29 L197 40 222 48 258 153 236 160 215 98 228 218 Q180 231 132 218 L145 98 124 160 102 153 138 48Z";
const shapes = {
  "Banarasi Saree": {
    outline: saree,
    seams:
      "M145 116 Q189 94 216 44 M145 125 Q193 100 221 55 M163 121 L151 227 M169 119 L165 228 M175 117 L179 229 M181 116 L193 228",
    trim: "M146 107 Q179 88 207 40 L216 43 Q196 86 144 120Z M127 213 Q181 229 232 213 L231 226 Q180 243 127 225Z",
  },
  "Kanjeevaram Saree": {
    outline: saree,
    seams:
      "M148 46 Q159 100 214 124 M144 58 Q159 112 215 134 M149 112 Q184 108 207 83 M176 129 L157 229 M181 133 L180 230 M187 135 L203 229",
    trim: "M142 42 L160 36 Q167 84 215 107 L216 125 Q160 107 142 42Z M126 194 Q183 211 231 194 L231 222 Q185 241 126 225Z M117 76 L142 88 134 96 113 85Z",
  },
  "Paithani Saree": {
    outline: saree,
    seams: "M145 46 Q158 99 212 126 M152 47 Q168 95 215 117 M168 120 L153 224 M178 123 L174 228 M190 125 L196 228",
    trim: "M143 43 L159 37 Q168 87 216 110 L217 130 Q157 110 143 43Z M129 205 Q181 219 228 205 L231 226 Q180 240 128 225Z",
  },
  Bandhani: {
    outline: "M130 57 Q177 9 223 48 L286 174 Q263 202 211 229 L162 149 111 207 76 174Z",
    seams: "M130 57 Q167 81 222 48 M123 73 Q169 98 228 61 M158 52 L255 205 M139 68 L92 187",
    trim: "M192 203 L266 143 276 158 202 217Z M88 148 L131 181 115 199 81 163Z",
  },
  "Mekhela Chador": {
    outline:
      "M158 38 Q180 59 202 38 L220 48 239 86 218 94 211 77 216 112 145 112 149 77 141 94 121 86 140 48Z M145 117 L216 117 228 228 132 228Z",
    seams: "M153 110 L205 39 M162 111 L214 44 M182 118 L171 228 M190 118 L179 228",
    trim: "M143 93 L196 35 210 42 151 113 141 113Z M130 182 H230 V196 H130Z M130 209 H230 V220 H130Z",
  },
  Kurta: {
    outline:
      "M161 44 Q180 72 199 44 L223 50 257 145 234 153 213 96 221 210 H139 L147 96 126 153 103 145 137 50Z",
    seams:
      "M158 44 Q161 62 176 63 V110 H184 V63 Q198 62 202 44 M139 199 H221 M108 133 L132 141 M228 141 L252 133",
  },
  Sherwani: {
    outline: coat,
    seams:
      "M163 40 Q180 50 197 40 M178 45 V226 M185 45 V226 M132 203 Q180 216 227 203 M103 140 L130 148 M232 148 L257 140",
    trim: "M161 26 H199 V40 Q180 49 161 40Z M131 211 Q180 224 229 211 L231 225 175 230 131 222Z",
  },
  Dhoti: {
    outline: "M125 66 Q179 76 235 66 Q262 121 216 220 L184 213 180 163 166 220 132 214 Q101 132 125 66Z",
    seams:
      "M121 78 Q177 91 240 78 M123 87 Q135 140 182 159 M121 107 Q143 155 178 166 M235 89 Q231 145 182 159 M241 113 Q226 159 182 170 M164 83 L182 145 199 85",
    trim: "M119 62 H245 V77 Q180 90 119 76Z M173 81 L186 80 176 196 162 188Z M125 201 L167 209 166 221 128 216Z M183 201 L221 209 217 223 181 216Z",
  },
  "Lehenga Choli": {
    outline:
      "M161 32 Q180 70 199 32 L219 38 246 81 225 90 211 68 215 100 145 100 149 68 135 90 114 81 141 38Z M148 113 H212 Q229 173 278 209 Q183 256 82 209 Q131 171 148 113Z",
    seams:
      "M142 92 H217 M145 122 H215 M154 121 Q143 168 111 221 M166 122 L145 231 M180 122 V239 M194 122 L215 231 M206 121 Q217 168 249 221",
    trim: "M88 190 Q180 231 272 190 L276 209 Q181 254 84 209Z",
  },
  Angarkha: {
    outline:
      "M162 38 L180 59 198 38 222 45 261 142 239 151 211 94 213 122 253 213 Q180 241 107 213 L147 122 149 94 121 151 99 142 138 45Z",
    seams:
      "M157 38 Q165 83 213 112 M145 121 Q180 132 215 121 M152 126 L131 223 M171 127 L161 230 M190 127 L198 230 M208 126 L228 223",
    trim: "M159 32 Q181 81 214 95 L214 110 Q166 74 151 34Z M105 205 Q180 229 255 205 L255 217 Q180 239 105 217Z",
  },
  Lungi: {
    outline: "M124 51 Q180 62 236 51 L243 220 Q180 234 117 220Z",
    seams: "M124 65 Q180 76 236 65 M200 56 L170 226 M206 55 L176 226 M117 205 Q180 218 243 205",
    trim: "M120 55 L238 55 V66 Q176 77 120 65Z M114 184 Q182 198 246 184 V201 Q180 215 114 201Z",
  },
  "Turban / Pagri": {
    outline:
      "M91 134 Q69 71 147 61 Q183 36 237 70 Q287 79 268 144 L251 173 Q179 196 105 168Z M233 180 Q265 174 268 209 L239 220 210 185Z",
    seams:
      "M91 134 Q156 111 237 70 M100 154 Q202 112 252 76 M107 167 Q209 136 268 92 M118 74 L168 103 M94 91 L136 118 M131 177 Q210 165 275 105",
    trim: "M84 124 Q160 110 230 61 L240 68 Q165 118 89 138Z",
  },
  "Phulkari Dupatta": {
    outline: "M134 39 Q204 53 227 34 L257 211 196 229 181 142 164 226 101 213Z",
    seams:
      "M134 39 Q158 93 226 35 M129 57 Q176 117 231 50 M175 84 L205 225 M145 79 L119 218 M210 71 L235 218",
    trim: "M99 185 L170 200 165 217 96 202Z M189 201 L258 182 262 198 190 217Z",
  },
} satisfies Record<string, { outline: string; seams: string; trim?: string }>;

export type GarmentName = keyof typeof shapes;
type Props = { name: GarmentName; colour: string; pattern: "plain" | "phulkari" | "zari"; scale: number };
export default function GarmentIllustration({ name, colour, pattern, scale }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const shape = shapes[name];
  const gold = "#F4CC86";
  return (
    <Svg
      width="100%"
      height={270}
      viewBox="0 0 360 270"
      accessibilityLabel={`Illustrative flat silhouette for ${name}`}
    >
      <Defs>
        <ClipPath id={id + "cut"}>
          <Path d={shape.outline} />
        </ClipPath>
        <LinearGradient id={id + "cloth"} x1="0" y1="0" x2="1" y2="0.4">
          <Stop offset="0" stopColor="#1E152B" />
          <Stop offset="0.32" stopColor={colour} />
          <Stop offset="0.52" stopColor={colour} />
          <Stop offset="1" stopColor="#281627" />
        </LinearGradient>
      </Defs>
      <Rect width="360" height="270" rx="18" fill="#162538" />
      <Circle cx="180" cy="130" r="108" fill="#F5CC7D" opacity={0.065} />
      <Circle cx="180" cy="130" r="117" stroke={gold} strokeWidth={0.6} opacity={0.32} fill="none" />
      <Ellipse cx="180" cy="245" rx="94" ry="7" fill="#071526" opacity={0.7} />
      <G transform={`translate(180 135) scale(${scale}) translate(-180 -135)`}>
        <Path d={shape.outline} fill={`url(#${id}cloth)`} stroke={gold} strokeWidth={2.5} />
        <G clipPath={`url(#${id}cut)`}>
          {pattern === "zari" &&
            Array.from({ length: 15 }, (_, i) => (
              <Path
                key={i}
                d={`M${75 + i * 15} 30 q-12 75 0 205 m4 0 q-10 -120 0 -205`}
                fill="none"
                stroke={gold}
                strokeWidth={1}
                opacity={0.65}
              />
            ))}
          {pattern === "phulkari" &&
            Array.from({ length: 8 }, (_, row) => (
              <Path
                key={row}
                d={Array.from(
                  { length: 7 },
                  (_, col) =>
                    `M${93 + col * 28 + (row % 2) * 14} ${50 + row * 24} l-6 -6 6 2 6 -2 -6 6 6 6 -6 -2 -6 2Z`,
                ).join(" ")}
                fill={gold}
              />
            ))}
          {name === "Bandhani" &&
            Array.from({ length: 13 }, (_, i) => (
              <Path
                key={i}
                d={`M75 ${42 + i * 14} l210 65`}
                stroke="#FFF0DF"
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray="0.1 14"
              />
            ))}
          {"trim" in shape && <Path d={shape.trim} fill={gold} opacity={0.75} />}
          <Path d={shape.seams} stroke={gold} strokeWidth={1.9} fill="none" />
          {name === "Sherwani" &&
            [60, 82, 104, 126, 148, 170].map((y) => <Circle key={y} cx={181} cy={y} r={3.4} fill={gold} />)}
        </G>
      </G>
    </Svg>
  );
}
