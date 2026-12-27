package gym.api;

import gym.api.generated.FriendsApi;
import gym.api.generated.model.FriendDto;
import gym.api.generated.model.InviteDto;
import gym.api.generated.model.ReceivedInviteDto;
import gym.friends.Friend;
import gym.friends.Invite;
import gym.friends.ShareTraining;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class FriendsController implements FriendsApi {

    private final ShareTraining sharing;
    private final CurrentUser user;

    FriendsController(ShareTraining sharing, CurrentUser user) {
        this.sharing = sharing;
        this.user = user;
    }

    @Override
    public ResponseEntity<List<FriendDto>> listFriends() {
        return ResponseEntity.ok(sharing.friendsOf(user.id()).stream().map(FriendsController::friend).toList());
    }

    @Override
    public ResponseEntity<Void> removeFriend(UUID id) {
        sharing.stopSharing(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<List<InviteDto>> listInvites() {
        return ResponseEntity.ok(sharing.openInvites(user.id()).stream().map(FriendsController::invite).toList());
    }

    @Override
    public ResponseEntity<InviteDto> createInvite() {
        return ResponseEntity.status(HttpStatus.CREATED).body(invite(sharing.invite(user.id(), user.name())));
    }

    @Override
    public ResponseEntity<ReceivedInviteDto> getInvite(String token) {
        Invite invite = sharing.received(token);
        return ResponseEntity.ok(new ReceivedInviteDto(invite.fromName(), invite.from().equals(user.id())));
    }

    @Override
    public ResponseEntity<FriendDto> acceptInvite(String token) {
        return ResponseEntity.ok(friend(sharing.accept(user.id(), user.name(), token)));
    }

    @Override
    public ResponseEntity<Void> revokeInvite(String token) {
        sharing.withdraw(user.id(), token);
        return ResponseEntity.noContent().build();
    }

    private static FriendDto friend(Friend friend) {
        return new FriendDto(friend.id().value(), friend.name(), friend.since().atOffset(ZoneOffset.UTC));
    }

    private static InviteDto invite(Invite invite) {
        return new InviteDto(invite.token(), invite.expiresAt().atOffset(ZoneOffset.UTC));
    }
}
