import type { UserDeletionResult, UserIdsParams } from "./user";

export default interface UserDetailsContext {
    readonly revision: number;
    readonly refreshUsers: () => void;
    readonly removeUsers: (params: UserIdsParams) => Promise<UserDeletionResult>;
}
