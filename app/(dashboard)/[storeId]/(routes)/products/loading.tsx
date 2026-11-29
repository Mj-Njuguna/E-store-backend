import { TableSkeleton } from "@/components/page-skeletons";

const Loading = () => <TableSkeleton label="Loading products" columns={6} thumbs filters />;

export default Loading;
