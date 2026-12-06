package progresa.springboot_tfg;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test") // H2 en memoria: ver src/test/resources/application-test.properties
class SpringBootTfgApplicationTests {

    @Test
    void contextLoads() {
    }

}
