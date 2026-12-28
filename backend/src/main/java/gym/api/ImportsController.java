package gym.api;

import gym.api.generated.ImportsApi;
import gym.api.generated.model.ImportResultDto;
import gym.api.generated.model.ImportSummaryDto;
import gym.api.generated.model.RejectedRowDto;
import gym.imports.ImportRecord;
import gym.imports.ImportWorkouts;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
class ImportsController implements ImportsApi {

    private static final int REJECTED_ROWS_SHOWN = 50;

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
            return ResponseEntity.status(HttpStatus.CREATED).body(result(result));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static ImportResultDto result(ImportWorkouts.Result result) {
        return new ImportResultDto()
                .summary(summary(result.record()))
                .rejectedRows(result.rejectedRows().stream().limit(REJECTED_ROWS_SHOWN)
                        .map(row -> new RejectedRowDto(row.line(), row.reason())).toList())
                .newExercises(result.newExercises().stream().map(Dtos::exerciseRef).toList())
                .latestWorkoutId(result.latestWorkoutId());
    }

    private static ImportSummaryDto summary(ImportRecord record) {
        return new ImportSummaryDto(record.id(), record.fileName(), record.importedAt().atOffset(ZoneOffset.UTC),
                record.rowsRead(), record.workoutsAdded(), record.workoutsUpdated(), record.workoutsUnchanged(),
                record.rowsRejected());
    }

    @Override
    public ResponseEntity<List<ImportSummaryDto>> listImports() {
        return ResponseEntity.ok(imports.recentImports(user.id()).stream().map(ImportsController::summary).toList());
    }
}
