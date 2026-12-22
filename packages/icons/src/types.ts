export type IconNode =
  | readonly [
      'path',
      {
        readonly d: string;
        readonly filled: boolean;
        readonly opacity?: number;
      },
    ]
  | readonly [
      'circle',
      {
        readonly cx: number;
        readonly cy: number;
        readonly r: number;
        readonly filled: boolean;
      },
    ];

export type IconDefinition = readonly IconNode[];
