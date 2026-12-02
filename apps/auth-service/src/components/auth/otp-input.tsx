import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "@/components/ui/input-otp";

export interface OtpInputProps {
	value: string;
	onChange: (value: string) => void;
	length?: number;
	disabled?: boolean;
	autoFocus?: boolean;
}

export function OtpInput({
	value,
	onChange,
	length = 6,
	disabled,
	autoFocus,
}: OtpInputProps) {
	return (
		<InputOTP
			maxLength={length}
			value={value}
			onChange={onChange}
			disabled={disabled}
			autoFocus={autoFocus}
			containerClassName="justify-center"
		>
			<InputOTPGroup>
				{Array.from({ length }).map((_, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: slots are positional and never reordered
					<InputOTPSlot key={`slot-${index}`} index={index} />
				))}
			</InputOTPGroup>
		</InputOTP>
	);
}
