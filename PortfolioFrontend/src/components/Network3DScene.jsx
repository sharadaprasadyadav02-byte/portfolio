export default function Network3DScene() {
  const orbitItems = [
    { label: "Java", className: "orb-java" },
    { label: "Spring Boot", className: "orb-spring" },
    { label: "REST API", className: "orb-rest" },
    { label: "MongoDB", className: "orb-mongo" },
    { label: "AWS", className: "orb-aws" },
    { label: "Docker", className: "orb-docker" },
  ];

  return (
    <div className="network-3d-scene" aria-hidden="true">
      <div className="tech-orbit-stage">
        <div className="orbit-ring ring-one">
          {orbitItems.slice(0, 3).map((item, index) => (
            <span className={`tech-orb ${item.className} orb-${index + 1}`} key={item.label}>
              {item.label}
            </span>
          ))}
        </div>
        <div className="orbit-ring ring-two">
          {orbitItems.slice(3).map((item, index) => (
            <span className={`tech-orb ${item.className} orb-${index + 4}`} key={item.label}>
              {item.label}
            </span>
          ))}
        </div>
        <div className="core-orb">
          <strong>Backend</strong>
          <span>Engineer</span>
        </div>
      </div>
      <div className="scene-depth-card">
        <strong>Production Stack</strong>
        <span>Java • APIs • Cloud Ready</span>
      </div>
    </div>
  );
}
