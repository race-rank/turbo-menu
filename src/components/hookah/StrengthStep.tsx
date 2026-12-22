import React, { forwardRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { strengthLabel, strengthValueText, type StrengthRange } from '@/services/hookahStrength';
import { StepPlaceholder } from './StepPlaceholder';

interface Props {
  /** Null until a hookah (and so a tobacco) is picked. */
  range: StrengthRange | null;
  /** The tobacco's menu name, for the hint above the slider. */
  tobaccoName?: string;
  value: number;
  onChange: (value: number) => void;
}

/** Step 2. Every label comes from strengthLabel, relative to the tobacco's range. */
export const StrengthStep = forwardRef<HTMLElement, Props>(({ range, tobaccoName, value, onChange }, ref) => (
  <section ref={ref} aria-labelledby="step-strength" className="scroll-mt-20">
    <h2 id="step-strength" className="text-xl font-semibold mb-4">Step 2: Strength</h2>
    {range ? (
      <Card className="bg-turbo-card border-border">
        <CardContent className="p-6 space-y-4">
          <p className="text-sm text-turbo-muted">
            {`How strong should your ${tobaccoName || 'tobacco'} be? Standard is how we usually serve it.`}
          </p>
          <div className="flex items-center justify-between">
            <span className="text-sm">{`Strength ${value}`}</span>
            <span data-testid="strength-current" className="text-sm font-medium text-primary">
              {strengthLabel(value, range)}
            </span>
          </div>
          <Slider
            value={[value]}
            min={range.min}
            max={range.max}
            step={1}
            onValueChange={([next]) => onChange(next)}
            thumbLabel="Strength"
            valueText={strengthValueText(value, range)}
            // 44 px thumb: a 20 px one was hard to grab one-handed.
            thumbClassName="h-11 w-11 border-4 shadow-md"
            className="w-full py-1"
          />
          <div className="flex justify-between text-xs text-turbo-muted">
            <span data-testid="strength-min">{strengthLabel(range.min, range)}</span>
            <span data-testid="strength-max">{strengthLabel(range.max, range)}</span>
          </div>
        </CardContent>
      </Card>
    ) : (
      <StepPlaceholder />
    )}
  </section>
));
StrengthStep.displayName = 'StrengthStep';
