import { createAvatarDataUri } from "inkfolk";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

type ProfileAvatarProps = {
  seed?: string;
  gender?: string;
  initials?: string;
  className?: string;
};

export default function ProfileAvatar({ seed, gender, initials = "?", className }: ProfileAvatarProps) {
  const stableSeed = seed?.trim() || initials || "employee";
  const normalizedGender = gender?.trim().toLowerCase();
  const portraitGender = ["m", "male", "masculine"].includes(normalizedGender || "")
    ? "masculine"
    : ["f", "female", "feminine"].includes(normalizedGender || "")
      ? "feminine"
      : undefined;
  const image = createAvatarDataUri({
    seed: stableSeed,
    size: 96,
    style: "studio",
    shape: "circle",
    background: "#fcfcfd",
    motion: false,
    ...(portraitGender ? { traits: { gender: portraitGender } } : {}),
  });

  return (
    <Avatar className={className}>
      <AvatarImage src={image} alt="" />
      <AvatarFallback aria-hidden="true">{initials}</AvatarFallback>
    </Avatar>
  );
}
