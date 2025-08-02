import { Paper, Stack, Title } from "@mantine/core";
import Inference from "./(components)/inference";
import styles from "./page.module.css";


export default function Home() {
  return (
    <div className={styles.page}>
      <Stack gap="xl" miw="30vw">
      
      <Paper shadow="md" p="md" bg="var(--mantine-color-gray-1)">
        <Title>SuPreM Segmentation</Title>
      </Paper>
      <Inference/>
      <a href="https://www.cs.jhu.edu/~zongwei/publication/li2023suprem.pdf">
        Refer to the paper
      </a>
      </Stack>
    </div>
  );
}
