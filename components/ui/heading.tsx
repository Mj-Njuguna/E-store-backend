interface HeadingProps {
  title: string;
  description: string;
}

/** Page title. One per page, so it is the h1. */
export const Heading: React.FC<HeadingProps> = ({
  title,
  description
}) => {
  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {description}
      </p>
    </div>
  );
};
