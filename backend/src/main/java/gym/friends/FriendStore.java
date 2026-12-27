package gym.friends;

import gym.shared.UserId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class FriendStore {

    private final JdbcClient jdbc;

    FriendStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Remembers the name that friends see. */
    public void saveName(UserId user, String name) {
        jdbc.sql("""
                INSERT INTO person (user_id, name) VALUES (:user, :name)
                ON CONFLICT (user_id) DO UPDATE SET name = excluded.name
                """).param("user", user.value()).param("name", name).update();
    }

    public List<Friend> friends(UserId user) {
        return jdbc.sql("""
                SELECT p.user_id, p.name, f.since FROM friendship f JOIN person p ON p.user_id = f.friend_id
                WHERE f.user_id = :user ORDER BY lower(p.name), p.user_id
                """).param("user", user.value())
                .query((row, n) -> new Friend(new UserId(row.getObject("user_id", UUID.class)), row.getString("name"),
                        instant(row, "since"))).list();
    }

    public boolean areFriends(UserId user, UserId other) {
        return jdbc.sql("SELECT count(*) FROM friendship WHERE user_id = :user AND friend_id = :other")
                .param("user", user.value()).param("other", other.value()).query(Integer.class).single() > 0;
    }

    /** In both directions. Does nothing when they already are. */
    public void addFriendship(UserId user, UserId other, Instant since) {
        jdbc.sql("""
                INSERT INTO friendship (user_id, friend_id, since) VALUES (:user, :other, :since), (:other, :user, :since)
                ON CONFLICT DO NOTHING
                """).param("user", user.value()).param("other", other.value())
                .param("since", since.atOffset(ZoneOffset.UTC)).update();
    }

    /** In both directions. @return false when they weren't friends */
    public boolean removeFriendship(UserId user, UserId other) {
        return jdbc.sql("""
                DELETE FROM friendship
                WHERE (user_id = :user AND friend_id = :other) OR (user_id = :other AND friend_id = :user)
                """).param("user", user.value()).param("other", other.value()).update() > 0;
    }

    public void addInvite(Invite invite) {
        jdbc.sql("DELETE FROM friend_invite WHERE expires_at < now()").update();
        jdbc.sql("INSERT INTO friend_invite (token, user_id, expires_at) VALUES (:token, :user, :expires)")
                .param("token", invite.token()).param("user", invite.from().value())
                .param("expires", invite.expiresAt().atOffset(ZoneOffset.UTC)).update();
    }

    /** Invites that haven't expired, newest first. */
    public List<Invite> invites(UserId from, Instant now) {
        return jdbc.sql("""
                SELECT i.token, i.user_id, i.expires_at, p.name
                FROM friend_invite i JOIN person p ON p.user_id = i.user_id
                WHERE i.user_id = :user AND i.expires_at > :now ORDER BY i.expires_at DESC
                """).param("user", from.value()).param("now", now.atOffset(ZoneOffset.UTC))
                .query(FriendStore::toInvite).list();
    }

    public Optional<Invite> invite(String token, Instant now) {
        return jdbc.sql("""
                SELECT i.token, i.user_id, i.expires_at, p.name
                FROM friend_invite i JOIN person p ON p.user_id = i.user_id
                WHERE i.token = :token AND i.expires_at > :now
                """).param("token", token).param("now", now.atOffset(ZoneOffset.UTC))
                .query(FriendStore::toInvite).optional();
    }

    /** Takes the invite, so that of two people accepting it at once only one succeeds. */
    public Optional<Invite> useInvite(String token, Instant now) {
        return jdbc.sql("""
                DELETE FROM friend_invite i USING person p
                WHERE p.user_id = i.user_id AND i.token = :token AND i.expires_at > :now
                RETURNING i.token, i.user_id, i.expires_at, p.name
                """).param("token", token).param("now", now.atOffset(ZoneOffset.UTC))
                .query(FriendStore::toInvite).optional();
    }

    /** @return false when there is no such invite from this user */
    public boolean deleteInvite(UserId from, String token) {
        return jdbc.sql("DELETE FROM friend_invite WHERE token = :token AND user_id = :user").param("token", token)
                .param("user", from.value()).update() > 0;
    }

    private static Invite toInvite(ResultSet row, int n) throws SQLException {
        return new Invite(row.getString("token"), new UserId(row.getObject("user_id", UUID.class)),
                row.getString("name"), instant(row, "expires_at"));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        return row.getObject(column, OffsetDateTime.class).toInstant();
    }
}
