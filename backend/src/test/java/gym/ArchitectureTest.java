package gym;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.stereotype.Component;

/** Every package is about one topic. This keeps it possible to read them one by one. */
@AnalyzeClasses(packages = "gym", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    /** A store, a use case or a controller, with the small classes inside it. */
    private static final DescribedPredicate<JavaClass> MADE_BY_SPRING = DescribedPredicate.describe("made by Spring",
            type -> outermost(type).isMetaAnnotatedWith(Component.class));
    private static final DescribedPredicate<JavaClass> STORES = DescribedPredicate.describe("stores",
            type -> outermost(type).getSimpleName().endsWith("Store"));

    private static JavaClass outermost(JavaClass type) {
        return type.getEnclosingClass().map(ArchitectureTest::outermost).orElse(type);
    }

    @ArchTest
    static final ArchRule topicsBuildOnEachOtherInOneDirection = slices().matching("gym.(*)..")
            .should().beFreeOfCycles();

    @ArchTest
    static final ArchRule theWebIsOnTop = noClasses().that().resideOutsideOfPackage("gym.api..")
            .should().dependOnClassesThat().resideInAPackage("gym.api..");

    @ArchTest
    static final ArchRule whatIsWorkedOutFromTheLogIsPlainJava = noClasses()
            .that(DescribedPredicate.not(MADE_BY_SPRING)).and().resideOutsideOfPackages("gym", "gym.api..")
            .should().dependOnClassesThat().resideOutsideOfPackages("gym..", "java..");

    @ArchTest
    static final ArchRule onlyStoresKnowTheDatabase = noClasses().that(DescribedPredicate.not(STORES))
            .should().dependOnClassesThat().resideInAnyPackage("java.sql..", "org.springframework.jdbc..");

    @ArchTest
    static final ArchRule storesAreSpringRepositories = classes().that().haveSimpleNameEndingWith("Store")
            .should().beAnnotatedWith("org.springframework.stereotype.Repository");
}
