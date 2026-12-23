package gym.api;

import gym.api.generated.ImportsApi;
import gym.api.generated.model.ImportResultDto;
import gym.api.generated.model.ImportSummaryDto;
import gym.application.ImportWorkouts;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
class ImportsController implements ImportsApi {

    private final ImportWorkouts imports;
    private final CurrentUser user;

    ImportsController(ImportWorkouts imports, CurrentUser user) {
        this.imports = imports;
        this.user = user;
    }

    @Override
    public ResponseEntity<ImportResultDto> importWorkouts(MultipartFile file) {
        try (InputStream content = file.getInputStream()) {
            String name = Objects.requireNonNullElse(file.getOriginalFilename(), "").replace("\0", "");
            var result = imports.importFile(user.id(), name.isBlank() ? "workouts.csv" : name, content);
            return ResponseEntity.status(HttpStatus.CREATED).body(Dtos.importResult(result));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public ResponseEntity<List<ImportSummaryDto>> listImports() {
        return ResponseEntity.ok(imports.recentImports(user.id()).stream().map(Dtos::importSummary).toList());
    }
}
