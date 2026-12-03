export interface UserProfile {
    id: string;
    name: string;
    username: string;
    email: string;
    avatarUri?: string | null;
    isAdmin?: boolean;
}
interface Persistence {
    readToken(): Promise<string | null>;
    readProfile(): Promise<UserProfile | null>;
    writeToken(token: string): Promise<void>;
    writeProfile(profile: UserProfile): Promise<void>;
    clear(): Promise<void>;
}
// Serialize mutations so a late 401 or profile response cannot delete/overwrite a newer login.
export function createSessionStore(persistence: Persistence) {
    let pending: Promise<unknown> = Promise.resolve();
    function serialize<T>(operation: () => Promise<T>): Promise<T> {
        const result = pending.then(operation);
        pending = result.catch(() => undefined);
        return result;
    }
    return {
        snapshot: () =>
            serialize(async () => ({
                token: await persistence.readToken(),
                user: await persistence.readProfile(),
            })),
        replace: (token: string, user: UserProfile) =>
            serialize(async () => {
                const previous = await persistence.readProfile();
                try {
                    await persistence.writeProfile({
                        ...user,
                        avatarUri:
                            user.avatarUri !== undefined
                                ? user.avatarUri
                                : previous?.id === user.id
                                  ? previous.avatarUri
                                  : null,
                    });
                    await persistence.writeToken(token);
                } catch (error) {
                    await persistence.clear();
                    throw error;
                }
            }),
        update: (token: string, user: UserProfile) =>
            serialize(async () => {
                if ((await persistence.readToken()) !== token) return false;
                const previous = await persistence.readProfile();
                if (previous?.id !== user.id) return false;
                await persistence.writeProfile({
                    ...user,
                    avatarUri:
                        user.avatarUri === undefined
                            ? previous.avatarUri
                            : user.avatarUri,
                });
                return true;
            }),
        clear: (expectedToken?: string | null) =>
            serialize(async () => {
                if (
                    expectedToken !== undefined &&
                    (await persistence.readToken()) !== expectedToken
                )
                    return false;
                await persistence.clear();
                return true;
            }),
    };
}
